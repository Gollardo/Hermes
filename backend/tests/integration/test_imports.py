import base64
import io
import zipfile
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, text

from app.core.config import Settings
from app.core.database import create_database_engine, create_session_factory
from app.main import create_app
from app.modules.backup.service import create_backup, restore_backup
from app.modules.imports.models import ImportProfile, ImportReceipt
from app.modules.operations.models import FinancialOperation

SETUP_PAYLOAD = {
    "master_password": "correct-master-password",
    "base_currency": "RUB",
    "timezone": "Europe/Moscow",
}

# Literal deterministic XLSX fixture: Jan 3 expense, Jan 1 income, Jan 2 expense.
MULTIDAY_XLSX_BASE64 = (
    "UEsDBBQAAAAIAAAAIVDz6XlMiwAAANkAAAAPAAAAeGwvd29ya2Jvb2sueG1sjY9BDoJADEWvQnoAiy5cEGDlDTzB"
    "CMWZQKeTtkaPL4rsXf389P/X/PYpOt9E5urFS7YOontpEG2IxMEOUiivl0mUg69W72hFKYwWiZwXPNX1GTmkDBuh"
    "0X8YMk1poIsMD6bsG0RpCZ4kW0zFoG+/H+ynVQ5MHVw9OH0qUGmTxg70CNi3uGdxn9O/AVBLAwQUAAAACAAAACFQ"
    "zvrrekEAAABZAAAAGgAAAHhsL19yZWxzL3dvcmtib29rLnhtbC5yZWxzswlKzUksyczPK87ILCi2s0HmKnim2CoV"
    "GSophCQWpaeW2CrpV+Tol+cXZRdnpKaWFOuDKUO9itwcJX07G31UkwBQSwMEFAAAAAgAAAAhUO3gJZj8AAAA2QIA"
    "ABgAAAB4bC93b3Jrc2hlZXRzL3NoZWV0MS54bWx90l1uwyAMB/CrRHnPDCTqw0SQuo8LrCewUtKgBYjAa7vbL8km"
    "1FWhb8bwt35ClhcfPuOgNRVXO7rYlgPR9AwQu0FbjE9+0m6+6X2wSPMxnCBOQeNxDdkRBGM7sGhcqeTae0NCJYO/"
    "FKEt+dztlmLPy4La0rjROH2gMPdNVJIUWv/lSAIpCUsHur/ESy5x1LELZiLj3UbsNRtD0v/fw4xMUpGkS3VWlWAS"
    "zrcekRn8oR0V04ibmlxIMLGrGK9Y/cBUJ1O9mji7N9WZ8QccMXxvgXKJBOIPQE0CNb+fxO9BTWb8+9VEMu5UdL7v"
    "td6S5aJJJrZkcLN0kLZZ/QBQSwECFAMUAAAACAAAACFQ8+l5TIsAAADZAAAADwAAAAAAAAAAAAAAgAEAAAAAeGwv"
    "d29ya2Jvb2sueG1sUEsBAhQDFAAAAAgAAAAhUM7663pBAAAAWQAAABoAAAAAAAAAAAAAAIABuAAAAHhsL19yZWxz"
    "L3dvcmtib29rLnhtbC5yZWxzUEsBAhQDFAAAAAgAAAAhUO3gJZj8AAAA2QIAABgAAAAAAAAAAAAAAIABMQEAAHhs"
    "L3dvcmtzaGVldHMvc2hlZXQxLnhtbFBLBQYAAAAAAwADAMsAAABjAgAAAAA="
)


def _headers(client: TestClient) -> dict[str, str]:
    return {"X-XSRF-TOKEN": str(client.cookies.get("XSRF-TOKEN"))}


def _account(client: TestClient, headers: dict[str, str], name: str, balance: str) -> str:
    response = client.post(
        "/api/v1/accounts",
        headers=headers,
        json={"type": "debit", "name": name, "initial_balance": balance},
    )
    assert response.status_code == 201
    return str(response.json()["id"])


def _category(client: TestClient, headers: dict[str, str], name: str, kind: str) -> str:
    response = client.post("/api/v1/categories", headers=headers, json={"name": name, "type": kind})
    assert response.status_code == 201
    return str(response.json()["id"])


def source(
    text: str = (
        "amount;description;status;date\n"
        "-10.50;Coffee;pending;2026-01-01\n"
        "-20;Food;done;2026-01-02\n"
    ),
) -> dict[str, Any]:
    return dict(
        filename="test.csv",
        content=base64.b64encode(text.encode()).decode(),
        mapping=dict(
            amount=0,
            description=1,
            direction=None,
            currency=None,
            source_date=3,
            date_format="iso",
        ),
    )


def xlsx_source() -> dict[str, Any]:
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as archive:
        archive.writestr(
            "xl/workbook.xml",
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" '
            'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
            '<sheets><sheet name="Statement" r:id="r1"/></sheets></workbook>',
        )
        archive.writestr(
            "xl/_rels/workbook.xml.rels",
            '<Relationships><Relationship Id="r1" '
            'Target="/xl/worksheets/sheet1.xml"/></Relationships>',
        )
        archive.writestr(
            "xl/worksheets/sheet1.xml",
            '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            "<sheetData>"
            '<row r="1"><c r="A1" t="inlineStr"><is><t>amount</t></is></c>'
            '<c r="B1" t="inlineStr"><is><t>description</t></is></c>'
            '<c r="C1" t="inlineStr"><is><t>date</t></is></c></row>'
            '<row r="2"><c r="A2"><v>-10.50</v></c>'
            '<c r="B2" t="inlineStr"><is><t>Bank coffee</t></is></c>'
            '<c r="C2" t="inlineStr"><is><t>2026-01-01</t></is></c></row>'
            "</sheetData></worksheet>",
        )
    return {
        "filename": "statement.xlsx",
        "content": base64.b64encode(stream.getvalue()).decode(),
        "worksheet": "Statement",
        "mapping": {
            "amount": 0,
            "description": 1,
            "direction": None,
            "currency": None,
            "source_date": 2,
            "date_format": "iso",
        },
    }


def multiday_xlsx_source() -> dict[str, Any]:
    return {
        "filename": "representative-multiday.xlsx",
        "content": MULTIDAY_XLSX_BASE64,
        "mapping": {
            "sheet": "Statement",
            "amount": 0,
            "description": 1,
            "direction": None,
            "currency": None,
            "source_date": 2,
            "date_format": "iso",
        },
    }


def decision(account: str, category: str, row: int = 2, amount: str = "10.50") -> dict[str, Any]:
    return dict(
        row=row,
        statement_account_id=account,
        action="new",
        operation=dict(
            type="expense",
            occurred_on="2026-01-01",
            amount=amount,
            description="Coffee",
            account_id=account,
            category_id=category,
        ),
    )


def test_commit_orders_reverse_chronological_rows_by_fact_date_then_source_row(
    postgres_database_settings: Settings,
) -> None:
    app = create_app(postgres_database_settings)
    with TestClient(app) as client:
        assert client.post("/api/v1/setup", json=SETUP_PAYLOAD).status_code == 201
        headers = _headers(client)
        account = _account(client, headers, "Bank", "0")
        expense = _category(client, headers, "Expense", "expense")
        income = _category(client, headers, "Income", "income")
        request = source(
            "amount;description;status;date\n"
            "-50;Later expense;done;2026-01-02\n"
            "100;Funding;done;2026-01-01\n"
            "-10;Same-day expense;done;2026-01-01\n"
        )
        later = decision(account, expense, 2, "50")
        later["operation"]["occurred_on"] = "2026-01-02"
        funding = decision(account, income, 3, "100")
        funding["operation"].update(type="income", occurred_on="2026-01-01", category_id=income)
        same_day = decision(account, expense, 4, "10")
        response = client.post(
            "/api/v1/imports/commit",
            headers=headers,
            json={**request, "decisions": [same_day, later, funding]},
        )

        assert response.status_code == 200, response.text
        assert [item["row"] for item in response.json()["results"]] == [3, 4, 2]
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "40.0000"


def test_commit_accepts_200_rows_and_rejects_201_with_period_guidance(
    postgres_database_settings: Settings,
) -> None:
    app = create_app(postgres_database_settings)
    with TestClient(app) as client:
        assert client.post("/api/v1/setup", json=SETUP_PAYLOAD).status_code == 201
        headers = _headers(client)
        account = _account(client, headers, "Bank", "200")
        category = _category(client, headers, "Expense", "expense")
        statement = "amount;description;status;date\n" + "".join(
            f"-1;Expense {index};done;2026-01-01\n" for index in range(1, 202)
        )
        request = source(statement)
        decisions = [decision(account, category, row, "1") for row in range(2, 203)]

        accepted = client.post(
            "/api/v1/imports/commit",
            headers=headers,
            json={**request, "decisions": decisions[:200]},
        )
        assert accepted.status_code == 200, accepted.text
        assert len(accepted.json()["results"]) == 200
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "0.0000"

        oversized = client.post(
            "/api/v1/imports/commit",
            headers=headers,
            json={**request, "decisions": decisions},
        )
        assert oversized.status_code == 422
        assert oversized.json()["detail"] == {"code": "import_limit", "row": None}
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "0.0000"


def test_import_preview_commit_retry_backup_and_rollback(
    postgres_database_settings: Settings,
) -> None:
    app = create_app(postgres_database_settings)
    with TestClient(app) as client:
        assert client.post("/api/v1/imports/inspect", json=source()).status_code in {401, 403}
        assert client.post("/api/v1/setup", json=SETUP_PAYLOAD).status_code == 201
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Food", "expense")
        request = source()
        preview = client.post(
            "/api/v1/imports/preview",
            headers=headers,
            json={**request, "account_id": account},
        )
        assert preview.status_code == 200, preview.text
        assert len(preview.json()["rows"]) == 2
        assert preview.json()["rows"][0]["raw"][2] == "pending"
        assert preview.json()["rows"][0]["source_date"] == "2026-01-01"
        assert preview.json()["rows"][0]["fact_date"] == "2026-01-01"
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "100.0000"
        assert (
            client.put(
                "/api/v1/imports/profiles",
                headers=headers,
                json={"name": "Example", "mapping": request["mapping"]},
            ).status_code
            == 200
        )
        body = {**request, "decisions": [decision(account, category)]}
        body["decisions"][0]["operation"]["description"] = ""
        response = client.post("/api/v1/imports/commit", headers=headers, json=body)
        assert response.status_code == 200, response.text
        operation_id = response.json()["results"][0]["operation_id"]
        again = client.post("/api/v1/imports/commit", headers=headers, json=body)
        assert again.status_code == 200 and again.json()["results"][0]["reused"]
        imported = client.get("/api/v1/operations/" + operation_id).json()
        assert imported["occurred_on"] == "2026-01-01"
        assert imported["description"] is None
        assert imported["import_provenance"] == [
            {
                "source_date": "2026-01-01",
                "source_description": "Coffee",
            }
        ]
        updated = client.put(
            "/api/v1/operations/" + operation_id,
            headers=headers,
            json={
                "version": imported["version"],
                "type": "expense",
                "occurred_on": "2026-01-02",
                "amount": "10.50",
                "description": "Owner description",
                "account_id": account,
                "category_id": category,
            },
        )
        assert updated.status_code == 200, updated.text
        edited = client.get("/api/v1/operations/" + operation_id).json()
        assert edited["occurred_on"] == "2026-01-02"
        assert edited["description"] == "Owner description"
        assert edited["import_provenance"] == imported["import_provenance"]
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "89.5000"
        # One valid row followed by an impossible expense must roll back both receipts and money.
        failing = source("amount;description\n-1;Small\n-999;Large\n")
        result = client.post(
            "/api/v1/imports/commit",
            headers=headers,
            json={
                **failing,
                "decisions": [
                    decision(account, category, 2, "1"),
                    decision(account, category, 3, "999"),
                ],
            },
        )
        assert result.status_code == 409, result.text
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "89.5000"
        factory = create_session_factory(create_database_engine(postgres_database_settings))
        with factory.begin() as session:
            backup = create_backup(session)
            assert len(backup.data.import_receipts) == 1
            assert backup.data.import_receipts[0].source_date == date(2026, 1, 1)
            assert backup.data.import_receipts[0].source_description == "Coffee"
            assert len(backup.data.import_profiles) == 1
            restore_backup(session, backup)
        exported = client.get("/api/v1/backup/export")
        assert exported.status_code == 200
        backup_document = exported.json()
        assert backup_document["data"]["import_receipts"][0]["source_date"] == "2026-01-01"
        assert backup_document["data"]["import_receipts"][0]["source_description"] == "Coffee"
        restored = client.post(
            "/api/v1/backup/restore",
            headers=headers,
            json={
                "backup": backup_document,
                "confirmation": "ЗАМЕНИТЬ ВСЕ ДАННЫЕ",
                "master_password": SETUP_PAYLOAD["master_password"],
            },
        )
        assert restored.status_code == 200, restored.text
        assert (
            client.get("/api/v1/operations/" + operation_id).json()["import_provenance"]
            == imported["import_provenance"]
        )
        from alembic import command
        from alembic.config import Config

        with pytest.raises(RuntimeError, match="[Ii]mport (provenance|receipts)"):
            command.downgrade(Config("alembic.ini"), "0014_one_off_plans")
        # Each migration commits independently. Newer revisions may already
        # have been rolled back when the provenance guard rejects this step.
        command.upgrade(Config("alembic.ini"), "head")

        assert client.post("/api/v1/imports/commit", headers=headers, json=body).json()["results"][
            0
        ]["reused"]
        # Changed decision cannot reuse the same source silently.
        body["decisions"][0]["operation"]["occurred_on"] = "2026-01-02"
        assert client.post("/api/v1/imports/commit", headers=headers, json=body).status_code == 422


def test_xlsx_authenticated_preview_commit_and_provenance_readback(
    postgres_database_settings: Settings,
) -> None:
    app = create_app(postgres_database_settings)
    with TestClient(app) as client:
        assert client.post("/api/v1/setup", json=SETUP_PAYLOAD).status_code == 201
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Coffee", "expense")
        request = xlsx_source()
        saved = client.put(
            "/api/v1/imports/profiles",
            headers=headers,
            json={"name": "Representative XLSX", "mapping": request["mapping"]},
        )
        assert saved.status_code == 200, saved.text

        preview = client.post(
            "/api/v1/imports/preview",
            headers=headers,
            json={**request, "account_id": account},
        )
        assert preview.status_code == 200, preview.text
        assert preview.json()["rows"][0]["source_date"] == "2026-01-01"
        assert preview.json()["rows"][0]["fact_date"] == "2026-01-01"
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "100.0000"

        selected = decision(account, category)
        selected["operation"].update(
            occurred_on="2026-01-02",
            description="Owner coffee note",
        )
        committed = client.post(
            "/api/v1/imports/commit",
            headers=headers,
            json={**request, "decisions": [selected]},
        )
        assert committed.status_code == 200, committed.text
        operation_id = committed.json()["results"][0]["operation_id"]
        operation = client.get(f"/api/v1/operations/{operation_id}").json()
        assert operation["occurred_on"] == "2026-01-02"
        assert operation["description"] == "Owner coffee note"
        assert operation["import_provenance"] == [
            {"source_date": "2026-01-01", "source_description": "Bank coffee"}
        ]

        exported = client.get("/api/v1/backup/export").json()
        restored = client.post(
            "/api/v1/backup/restore",
            headers=headers,
            json={
                "backup": exported,
                "confirmation": "ЗАМЕНИТЬ ВСЕ ДАННЫЕ",
                "master_password": SETUP_PAYLOAD["master_password"],
            },
        )
        assert restored.status_code == 200, restored.text
        assert client.get(f"/api/v1/operations/{operation_id}").json() == operation


def test_literal_multiday_xlsx_authenticated_review_post_export_restore_readback(
    postgres_database_settings: Settings,
) -> None:
    """Exercise the authenticated API boundary with one literal multi-day workbook."""
    with TestClient(create_app(postgres_database_settings)) as client:
        assert client.post("/api/v1/imports/preview", json={}).status_code in {401, 403}
        assert client.post("/api/v1/setup", json=SETUP_PAYLOAD).status_code == 201
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        expense = _category(client, headers, "Expense", "expense")
        income = _category(client, headers, "Income", "income")
        request = multiday_xlsx_source()

        saved = client.put(
            "/api/v1/imports/profiles",
            headers=headers,
            json={"name": "Literal multi-day XLSX", "mapping": request["mapping"]},
        )
        assert saved.status_code == 200, saved.text

        existing_payload = decision(account, expense, row=4, amount="10")["operation"]
        existing_payload.update(occurred_on="2026-01-02", description="Existing coffee")
        existing = client.post("/api/v1/operations", headers=headers, json=existing_payload).json()
        plan_response = client.post(
            "/api/v1/scheduling/one-off-plans",
            headers=headers,
            json={
                "type": "expense",
                "scheduled_on": "2026-01-03",
                "amount": "20",
                "account_id": account,
                "category_id": expense,
                "description": "Rent plan",
            },
        )
        assert plan_response.status_code == 201, plan_response.text
        plan = plan_response.json()
        balance_before_preview = client.get("/api/v1/accounts").json()[0]["balance"]

        preview_response = client.post(
            "/api/v1/imports/preview",
            headers=headers,
            json={**request, "account_id": account},
        )
        assert preview_response.status_code == 200, preview_response.text
        preview = preview_response.json()
        assert [row["source_date"] for row in preview["rows"]] == [
            "2026-01-03",
            "2026-01-01",
            "2026-01-02",
        ]
        # The API returns every parsed source date; inclusive period filtering is browser-local.
        assert [row["row"] for row in preview["rows"] if row["source_date"] <= "2026-01-02"] == [
            3,
            4,
        ]
        assert client.get("/api/v1/accounts").json()[0]["balance"] == balance_before_preview
        factory = create_session_factory(create_database_engine(postgres_database_settings))
        with factory() as session:
            assert session.scalar(select(func.count()).select_from(ImportReceipt)) == 0

        plan_search = client.post(
            "/api/v1/imports/candidates",
            headers=headers,
            json={
                "account_id": account,
                "fact_date": "2026-01-03",
                "direction": "expense",
                "amount": "20",
                "source_description": "Rent plan",
                "window_days": 3,
            },
        )
        fact_search = client.post(
            "/api/v1/imports/candidates",
            headers=headers,
            json={
                "account_id": account,
                "fact_date": "2026-01-02",
                "direction": "expense",
                "amount": "10",
                "source_description": "Existing coffee",
                "window_days": 3,
            },
        )
        assert plan_search.status_code == fact_search.status_code == 200
        assert plan_search.json()["plans"][0]["id"] == plan["id"]
        assert fact_search.json()["facts"][0]["id"] == existing["id"]

        plan_decision = decision(account, expense, row=2, amount="20")
        plan_decision["operation"].update(occurred_on="2026-01-03", description="Rent plan")
        plan_decision.update(
            action="plan", occurrence_id=plan["id"], occurrence_version=plan["version"]
        )
        income_decision = decision(account, income, row=3, amount="100")
        income_decision["operation"].update(
            type="income", occurred_on="2026-01-01", category_id=income, description="Salary"
        )
        existing_decision = decision(account, expense, row=4, amount="10")
        existing_decision["operation"].update(
            occurred_on="2026-01-02", description="Existing coffee"
        )
        existing_decision.update(
            action="existing", existing_id=existing["id"], existing_version=existing["version"]
        )
        committed = client.post(
            "/api/v1/imports/commit",
            headers=headers,
            json={
                **request,
                "decisions": [plan_decision, existing_decision, income_decision],
            },
        )
        assert committed.status_code == 200, committed.text
        results = committed.json()["results"]
        assert [result["row"] for result in results] == [3, 4, 2]
        assert results[1]["operation_id"] == existing["id"]

        details = {
            result["row"]: client.get(f"/api/v1/operations/{result['operation_id']}").json()
            for result in results
        }
        assert details[3]["import_provenance"] == [
            {"source_date": "2026-01-01", "source_description": "Salary"}
        ]
        assert details[4]["import_provenance"] == [
            {"source_date": "2026-01-02", "source_description": "Existing coffee"}
        ]
        assert details[2]["import_provenance"] == [
            {"source_date": "2026-01-03", "source_description": "Rent plan"}
        ]

        exported_response = client.get("/api/v1/backup/export")
        assert exported_response.status_code == 200
        exported = exported_response.json()
        assert len(exported["data"]["import_receipts"]) == 3
        restored = client.post(
            "/api/v1/backup/restore",
            headers=headers,
            json={
                "backup": exported,
                "confirmation": "ЗАМЕНИТЬ ВСЕ ДАННЫЕ",
                "master_password": SETUP_PAYLOAD["master_password"],
            },
        )
        assert restored.status_code == 200, restored.text
        for result in results:
            assert (
                client.get(f"/api/v1/operations/{result['operation_id']}").json()
                == details[result["row"]]
            )


def test_profile_source_dates_invalid_rows_and_legacy_upgrade(
    postgres_database_settings: Settings,
) -> None:
    app = create_app(postgres_database_settings)
    with TestClient(app) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        mapping = source()["mapping"]
        saved = client.put(
            "/api/v1/imports/profiles",
            headers=headers,
            json={"name": "Dated CSV", "mapping": mapping},
        )
        assert saved.status_code == 200, saved.text
        profile = next(
            item
            for item in client.get("/api/v1/imports/profiles").json()
            if item["name"] == "Dated CSV"
        )
        assert profile["mapping"]["source_date"] == 3
        assert profile["mapping"]["date_format"] == "iso"

        future = (date.today() + timedelta(days=1)).isoformat()
        statement = source(
            "amount;description;status;date\n"
            "-10;Missing;pending;\n"
            "-20;Invalid;done;31/01/2026\n"
            f"-30;Future;done;{future}\n"
        )
        preview = client.post(
            "/api/v1/imports/preview",
            headers=headers,
            json={**statement, "account_id": account},
        )
        assert preview.status_code == 200, preview.text
        rows = preview.json()["rows"]
        assert [row["date_error"] for row in rows] == [
            "Invalid source date",
            "Invalid source date",
            "Future source date",
        ]
        assert rows[0]["source_date"] is None and rows[0]["fact_date"] is None
        assert rows[2]["source_date"] == future and rows[2]["fact_date"] == future

        factory = create_session_factory(create_database_engine(postgres_database_settings))
        with factory.begin() as session:
            session.add(
                ImportProfile(
                    name="Legacy",
                    mapping={
                        "amount": 0,
                        "description": 1,
                        "direction": None,
                        "currency": None,
                    },
                )
            )
        legacy = next(
            item
            for item in client.get("/api/v1/imports/profiles").json()
            if item["name"] == "Legacy"
        )
        assert "source_date" not in legacy["mapping"]
        blocked = client.post(
            "/api/v1/imports/preview",
            headers=headers,
            json={**source(), "mapping": legacy["mapping"], "account_id": account},
        )
        assert blocked.status_code == 422
        upgraded_mapping = {**legacy["mapping"], "source_date": 3, "date_format": "iso"}
        upgraded = client.put(
            "/api/v1/imports/profiles",
            headers=headers,
            json={"name": "Legacy", "mapping": upgraded_mapping},
        )
        assert upgraded.status_code == 200, upgraded.text


def test_plan_confirmation_uses_user_date_and_existing_fact_without_reposting(
    postgres_database_settings: Settings,
) -> None:
    app = create_app(postgres_database_settings)
    with TestClient(app) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Food", "expense")
        future = (date.today() + timedelta(days=2)).isoformat()
        plan_response = client.post(
            "/api/v1/scheduling/one-off-plans",
            headers=headers,
            json=dict(
                type="expense",
                scheduled_on=future,
                amount="10",
                account_id=account,
                category_id=category,
                description="Coffee",
            ),
        )
        assert plan_response.status_code == 201, plan_response.text
        plan = plan_response.json()
        entry = decision(account, category)
        entry["operation"]["description"] = "Noisy bank merchant text"
        entry.update(action="plan", occurrence_id=plan["id"], occurrence_version=plan["version"])
        response = client.post(
            "/api/v1/imports/commit", headers=headers, json={**source(), "decisions": [entry]}
        )
        assert response.status_code == 200, response.text
        op = response.json()["results"][0]["operation_id"]
        imported_plan = client.get("/api/v1/operations/" + op).json()
        assert imported_plan["occurred_on"] == "2026-01-01"
        assert imported_plan["description"] == "Coffee"
        # A fresh plan can attach to a separately entered matching fact without a ledger write.
        plan2 = client.post(
            "/api/v1/scheduling/one-off-plans",
            headers=headers,
            json=dict(
                type="expense",
                scheduled_on=future,
                amount="20",
                account_id=account,
                category_id=category,
            ),
        ).json()
        payload = decision(account, category, 3, "20")["operation"]
        payload["description"] = "Owner-reviewed existing meaning"
        fact = client.post("/api/v1/operations", headers=headers, json=payload).json()
        entry2 = decision(account, category, 3, "20")
        entry2["operation"]["description"] = "Different statement text"
        entry2.update(
            action="plan",
            occurrence_id=plan2["id"],
            occurrence_version=plan2["version"],
            existing_id=fact["id"],
            existing_version=fact["version"],
        )
        before = client.get("/api/v1/accounts").json()
        linked = client.post(
            "/api/v1/imports/commit", headers=headers, json={**source(), "decisions": [entry2]}
        )
        assert linked.status_code == 200, linked.text
        assert client.get("/api/v1/accounts").json() == before
        preserved = client.get("/api/v1/operations/" + fact["id"]).json()
        assert preserved["description"] == "Owner-reviewed existing meaning"


def test_concurrent_import_and_invalid_currency_future_date(
    postgres_database_settings: Settings,
) -> None:
    from app.application.imports import commit
    from app.modules.imports.schemas import CommitRequest

    app = create_app(postgres_database_settings)
    with TestClient(app) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Food", "expense")
        body = {**source(), "decisions": [decision(account, category)]}
        factory = create_session_factory(create_database_engine(postgres_database_settings))

        def run() -> dict[str, Any]:
            with factory.begin() as session:
                return commit(session, CommitRequest.model_validate(body))

        with ThreadPoolExecutor(max_workers=2) as executor:
            results = list(executor.map(lambda _: run(), range(2)))
        assert results[0]["results"][0]["operation_id"] == results[1]["results"][0]["operation_id"]
        with factory() as session:
            assert session.scalar(select(func.count()).select_from(ImportReceipt)) == 1
            assert (
                session.get(FinancialOperation, UUID(results[0]["results"][0]["operation_id"]))
                is not None
            )
        body = source("amount;description;currency\n-10.50;Coffee;USD\n")
        body["mapping"]["currency"] = 2
        body["decisions"] = [decision(account, category)]
        assert client.post("/api/v1/imports/commit", headers=headers, json=body).status_code == 422
        body = source("amount;description\n-10.50;Future\n")
        item = decision(account, category)
        item["operation"]["occurred_on"] = (date.today() + timedelta(days=2)).isoformat()
        body["decisions"] = [item]
        assert client.post("/api/v1/imports/commit", headers=headers, json=body).status_code == 409


def test_matching_explains_candidates_and_preview_is_read_only(
    postgres_database_settings: Settings,
) -> None:
    with TestClient(create_app(postgres_database_settings)) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Food", "expense")
        client.post(
            "/api/v1/operations", headers=headers, json=decision(account, category)["operation"]
        )
        response = client.post(
            "/api/v1/imports/preview",
            headers=headers,
            json={**source(), "account_id": account},
        )
        assert response.status_code == 200, response.text
        assert response.headers["cache-control"] == "no-store"
        reasons = response.json()["rows"][0]["facts"][0]["reasons"]
        assert reasons == ["amount", "description", "date"]
        factory = create_session_factory(create_database_engine(postgres_database_settings))
        with factory() as session:
            assert session.scalar(select(func.count()).select_from(ImportReceipt)) == 0


def test_row_candidate_search_uses_its_fact_date_window_and_ranks_suggestions(
    postgres_database_settings: Settings,
) -> None:
    with TestClient(create_app(postgres_database_settings)) as client:
        assert client.post("/api/v1/imports/candidates", json={}).status_code in {401, 403}
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "200")
        category = _category(client, headers, "Food", "expense")
        fact_date = date.today()

        matching = decision(account, category)
        matching["operation"].update(
            occurred_on=fact_date.isoformat(), amount="10.50", description="Coffee shop"
        )
        matching_fact = client.post(
            "/api/v1/operations", headers=headers, json=matching["operation"]
        ).json()
        manual = decision(account, category)
        manual["operation"].update(
            occurred_on=(fact_date - timedelta(days=2)).isoformat(),
            amount="7.25",
            description="Groceries",
        )
        manual_fact = client.post(
            "/api/v1/operations", headers=headers, json=manual["operation"]
        ).json()
        outside = decision(account, category)
        outside["operation"].update(
            occurred_on=(fact_date - timedelta(days=8)).isoformat(),
            amount="8",
            description="Older purchase",
        )
        outside_fact = client.post(
            "/api/v1/operations", headers=headers, json=outside["operation"]
        ).json()
        plan = client.post(
            "/api/v1/scheduling/one-off-plans",
            headers=headers,
            json=dict(
                type="expense",
                scheduled_on=fact_date.isoformat(),
                amount="10.50",
                account_id=account,
                category_id=category,
                description="Coffee plan",
            ),
        )
        assert plan.status_code == 201, plan.text

        request = dict(
            account_id=account,
            fact_date=fact_date.isoformat(),
            direction="expense",
            amount="10.50",
            source_description="Coffee statement merchant",
            window_days=3,
        )
        response = client.post("/api/v1/imports/candidates", headers=headers, json=request)
        assert response.status_code == 200, response.text
        assert response.headers["cache-control"] == "no-store"
        facts = response.json()["facts"]
        assert [candidate["id"] for candidate in facts] == [matching_fact["id"], manual_fact["id"]]
        assert facts[0]["reasons"] == ["amount", "description", "date"]
        assert facts[1]["reasons"] == []
        assert response.json()["plans"][0]["id"] == plan.json()["id"]

        cancelled = client.post(
            f"/api/v1/scheduling/occurrences/{plan.json()['id']}/cancel",
            headers=headers,
            json={"version": plan.json()["version"]},
        )
        assert cancelled.status_code == 200, cancelled.text
        refreshed = client.post("/api/v1/imports/candidates", headers=headers, json=request)
        assert refreshed.status_code == 200, refreshed.text
        assert refreshed.json()["plans"] == []

        widened = client.post(
            "/api/v1/imports/candidates", headers=headers, json={**request, "window_days": 10}
        )
        assert widened.status_code == 200, widened.text
        assert [candidate["id"] for candidate in widened.json()["facts"]] == [
            matching_fact["id"],
            manual_fact["id"],
            outside_fact["id"],
        ]


def test_candidate_search_accepts_the_full_source_description_boundary(
    postgres_database_settings: Settings,
) -> None:
    with TestClient(create_app(postgres_database_settings)) as client:
        assert client.post("/api/v1/setup", json=SETUP_PAYLOAD).status_code == 201
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        request = {
            "account_id": account,
            "fact_date": date.today().isoformat(),
            "direction": "expense",
            "amount": "1.00",
            "source_description": "Б" * 4000,
            "window_days": 3,
        }

        accepted = client.post("/api/v1/imports/candidates", headers=headers, json=request)
        assert accepted.status_code == 200, accepted.text
        assert accepted.json() == {"facts": [], "plans": []}

        rejected = client.post(
            "/api/v1/imports/candidates",
            headers=headers,
            json={**request, "source_description": "Б" * 4001},
        )
        assert rejected.status_code == 422


def test_stale_plan_rolls_back_and_deleted_fact_is_not_recreated(
    postgres_database_settings: Settings,
) -> None:
    with TestClient(create_app(postgres_database_settings)) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Food", "expense")
        plan = client.post(
            "/api/v1/scheduling/one-off-plans",
            headers=headers,
            json=dict(
                type="expense",
                scheduled_on=(date.today() + timedelta(days=2)).isoformat(),
                amount="10",
                account_id=account,
                category_id=category,
            ),
        ).json()
        entry = decision(account, category)
        entry.update(
            action="plan", occurrence_id=plan["id"], occurrence_version=plan["version"] + 1
        )
        response = client.post(
            "/api/v1/imports/commit", headers=headers, json={**source(), "decisions": [entry]}
        )
        assert response.status_code == 422
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "100.0000"
        body = {**source(), "decisions": [decision(account, category)]}
        result = client.post("/api/v1/imports/commit", headers=headers, json=body).json()
        op = result["results"][0]["operation_id"]
        assert (
            client.delete(
                "/api/v1/operations/" + op, headers=headers, params={"version": 1}
            ).status_code
            == 204
        )
        repeated = client.post("/api/v1/imports/commit", headers=headers, json=body)
        assert repeated.status_code == 200
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "100.0000"
        preview = client.post(
            "/api/v1/imports/preview",
            headers=headers,
            json={**source(), "account_id": account},
        ).json()
        assert preview["rows"][0]["imported_deleted"]


def test_transfer_second_statement_links_without_double_movement(
    postgres_database_settings: Settings,
) -> None:
    with TestClient(create_app(postgres_database_settings)) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        source_id = _account(client, headers, "Bank", "100")
        destination_id = _account(client, headers, "Savings", "0")
        entry = dict(
            row=2,
            statement_account_id=source_id,
            action="new",
            operation=dict(
                type="transfer",
                occurred_on="2026-01-01",
                amount="10.50",
                account_id=source_id,
                destination_account_id=destination_id,
                description="Transfer",
            ),
        )
        result = client.post(
            "/api/v1/imports/commit", headers=headers, json={**source(), "decisions": [entry]}
        )
        assert result.status_code == 200, result.text
        op = result.json()["results"][0]["operation_id"]
        entry.update(
            action="existing",
            statement_account_id=destination_id,
            existing_id=op,
            existing_version=1,
        )
        incoming = source("amount;description\n10.50;Transfer\n")
        response = client.post(
            "/api/v1/imports/commit", headers=headers, json={**incoming, "decisions": [entry]}
        )
        assert response.status_code == 200, response.text
        balances = {a["id"]: a["balance"] for a in client.get("/api/v1/accounts").json()}
        assert balances == {source_id: "89.5000", destination_id: "10.5000"}


def test_migration_metadata_matches_and_guarded_downgrade(
    postgres_database_settings: Settings,
) -> None:
    from alembic import command
    from alembic.config import Config

    config = Config("alembic.ini")
    command.check(config)
    command.downgrade(config, "0017_auth_admission")
    engine = create_database_engine(postgres_database_settings)
    legacy_receipt_id = "00000000-0000-0000-0000-000000000018"
    with engine.begin() as connection:
        connection.execute(
            text(
                "INSERT INTO import_receipts "
                "(id, source_key, decision_hash, operation_id) "
                "VALUES (:id, :source_key, :decision_hash, :operation_id)"
            ),
            {
                "id": legacy_receipt_id,
                "source_key": "a" * 64,
                "decision_hash": "b" * 64,
                "operation_id": "00000000-0000-0000-0000-000000000019",
            },
        )
    command.upgrade(config, "head")
    with engine.begin() as connection:
        migrated = connection.execute(
            text("SELECT source_date, source_description FROM import_receipts WHERE id = :id"),
            {"id": legacy_receipt_id},
        ).one()
        assert migrated == (None, None)
        connection.execute(
            text("DELETE FROM import_receipts WHERE id = :id"), {"id": legacy_receipt_id}
        )
    engine.dispose()
    command.downgrade(config, "0014_one_off_plans")
    command.upgrade(config, "head")
    command.check(config)


def test_import_fund_coverage_and_exact_fund_expense(postgres_database_settings: Settings) -> None:
    with TestClient(create_app(postgres_database_settings)) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Food", "expense")
        fund = client.post(
            "/api/v1/funds",
            headers=headers,
            json=dict(
                name="Food reserve",
                allocation_percentage="50",
                initial_account_id=account,
                initial_amount="95",
                initial_occurred_on="2026-01-01",
            ),
        )
        assert fund.status_code == 201, fund.text
        body = {**source(), "decisions": [decision(account, category)]}
        response = client.post("/api/v1/imports/commit", headers=headers, json=body)
        assert response.status_code == 409, response.text
        assert response.json()["detail"]["row"] == 2
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "100.0000"
        body["decisions"][0]["operation"]["fund_id"] = fund.json()["id"]
        posted = client.post("/api/v1/imports/commit", headers=headers, json=body)
        assert posted.status_code == 200, posted.text
        assert client.get("/api/v1/funds").json()[0]["total_balance"] == "84.5000"


def test_import_recurring_snapshot_preserves_rule_and_siblings(
    postgres_database_settings: Settings,
) -> None:
    with TestClient(create_app(postgres_database_settings)) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Food", "expense")
        today = date.today()
        response = client.post(
            "/api/v1/scheduling/rules",
            headers=headers,
            json=dict(
                type="expense",
                frequency="daily",
                start_on=today.isoformat(),
                end_on=(today + timedelta(days=2)).isoformat(),
                amount="10",
                account_id=account,
                category_id=category,
                description="Coffee",
            ),
        )
        assert response.status_code == 201, response.text
        rules_before = client.get("/api/v1/scheduling/rules").json()
        page = client.get("/api/v1/scheduling/occurrences").json()
        plan = page["items"][0]
        entry = decision(account, category)
        entry.update(action="plan", occurrence_id=plan["id"], occurrence_version=plan["version"])
        posted = client.post(
            "/api/v1/imports/commit", headers=headers, json={**source(), "decisions": [entry]}
        )
        assert posted.status_code == 200, posted.text
        assert client.get("/api/v1/scheduling/rules").json() == rules_before
        after = client.get("/api/v1/scheduling/occurrences").json()["items"]
        for before in page["items"]:
            current = next(p for p in after if p["id"] == before["id"])
            if before["id"] == plan["id"]:
                assert current["status"] == "confirmed"
                assert current["amount"] == "10.5000"
                assert current["due_on"] == before["due_on"]
            else:
                assert current == before


def _grouped_plan_request(
    client: TestClient,
    headers: dict[str, str],
    account: str,
    category: str,
    amounts: tuple[str, ...] = ("10.1234", "20.5678", "3.0001"),
) -> tuple[dict[str, Any], dict[str, Any]]:
    plan = client.post(
        "/api/v1/scheduling/one-off-plans",
        headers=headers,
        json=dict(
            type="expense",
            scheduled_on=(date.today() + timedelta(days=1)).isoformat(),
            amount="10",
            account_id=account,
            category_id=category,
            description="Coffee plan",
        ),
    ).json()
    entries = [decision(account, category, row, amount) for row, amount in enumerate(amounts, 2)]
    for entry in entries:
        entry.update(action="plan", occurrence_id=plan["id"], occurrence_version=plan["version"])
    body = {
        **source("amount;description\n" + "".join(f"-{a};Coffee\n" for a in amounts)),
        "decisions": entries,
        "merge_plan_rows": [[entry["row"] for entry in entries]],
    }
    return plan, body


def test_grouped_plan_import_exact_retry_conflict_and_backup(
    postgres_database_settings: Settings,
) -> None:
    from copy import deepcopy

    app = create_app(postgres_database_settings)
    with TestClient(app) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Coffee", "expense")
        plan, body = _grouped_plan_request(client, headers, account, category)
        response = client.post("/api/v1/imports/commit", headers=headers, json=body)
        assert response.status_code == 200, response.text
        results = response.json()["results"]
        assert len(results) == 3
        ids = {item["operation_id"] for item in results}
        assert len(ids) == 1
        operation_id = ids.pop()
        operation = client.get("/api/v1/operations/" + operation_id).json()
        assert operation["amount"] == "33.6913"
        assert operation["occurred_on"] == "2026-01-01"
        assert operation["description"] == "Coffee plan"
        assert operation["import_provenance"] == [
            {"source_date": None, "source_description": "Coffee"},
            {"source_date": None, "source_description": "Coffee"},
            {"source_date": None, "source_description": "Coffee"},
        ]
        assert len(operation["movements"]) == 1
        actual_plan = client.get("/api/v1/scheduling/occurrences/" + plan["id"]).json()
        assert actual_plan["amount"] == "33.6913"
        assert actual_plan["scheduled_on"] == plan["scheduled_on"]
        assert actual_plan["actual_operation_id"] == operation_id
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "66.3087"
        # Group membership order does not alter its identity.
        retry = deepcopy(body)
        retry["merge_plan_rows"][0].reverse()
        again = client.post("/api/v1/imports/commit", headers=headers, json=retry)
        assert again.status_code == 200, again.text
        assert all(item["reused"] for item in again.json()["results"])
        for mode in ("subset", "single", "description"):
            changed = deepcopy(body)
            if mode == "subset":
                changed["decisions"] = changed["decisions"][:2]
                changed["merge_plan_rows"] = [[2, 3]]
            elif mode == "single":
                changed["decisions"] = changed["decisions"][:1]
                changed["merge_plan_rows"] = []
            else:
                changed["decisions"][1]["operation"]["description"] = "Changed"
            rejected = client.post("/api/v1/imports/commit", headers=headers, json=changed)
            assert rejected.status_code == 422
            assert rejected.json()["detail"]["code"] == "import_conflict"
        factory = create_session_factory(create_database_engine(postgres_database_settings))
        with factory.begin() as session:
            backup = create_backup(session)
            assert len(backup.data.import_receipts) == 3
            assert len({r.operation_id for r in backup.data.import_receipts}) == 1
            assert {r.source_description for r in backup.data.import_receipts} == {"Coffee"}
            restore_backup(session, backup)
        replay = client.post("/api/v1/imports/commit", headers=headers, json=body)
        assert replay.status_code == 200, replay.text
        assert all(item["reused"] for item in replay.json()["results"])
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "66.3087"
        preview_body = {k: v for k, v in body.items() if k not in {"decisions", "merge_plan_rows"}}
        preview_body.update(account_id=account)
        preview = client.post("/api/v1/imports/preview", headers=headers, json=preview_body).json()
        assert {row["imported_id"] for row in preview["rows"]} == {operation_id}


@pytest.mark.parametrize("failure", ["amount", "balance", "stale", "date", "ungrouped", "overflow"])
def test_grouped_plan_failure_rolls_back_every_effect(
    postgres_database_settings: Settings,
    failure: str,
) -> None:
    app = create_app(postgres_database_settings)
    with TestClient(app) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Coffee", "expense")
        amounts = ("10", "200") if failure == "balance" else ("10", "20")
        if failure == "overflow":
            amounts = ("9999999999999999.9999", "1")
        plan, body = _grouped_plan_request(client, headers, account, category, amounts)
        if failure == "amount":
            body["decisions"][1]["operation"]["amount"] = "19"
        elif failure == "stale":
            for entry in body["decisions"]:
                entry["occurrence_version"] += 1
        elif failure == "date":
            body["decisions"][1]["operation"]["occurred_on"] = "2026-01-02"
        elif failure == "ungrouped":
            body["merge_plan_rows"] = []
        response = client.post("/api/v1/imports/commit", headers=headers, json=body)
        assert response.status_code in {409, 422}, response.text
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "100.0000"
        unchanged = client.get("/api/v1/scheduling/occurrences/" + plan["id"]).json()
        assert unchanged["status"] == "pending"
        assert unchanged["version"] == plan["version"]
        factory = create_session_factory(create_database_engine(postgres_database_settings))
        with factory.begin() as session:
            assert session.scalar(select(func.count()).select_from(ImportReceipt)) == 0
            assert session.scalar(select(func.count()).select_from(FinancialOperation)) == 1


def test_concurrent_group_import_creates_one_operation(
    postgres_database_settings: Settings,
) -> None:
    app = create_app(postgres_database_settings)
    with TestClient(app) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Coffee", "expense")
        _, body = _grouped_plan_request(client, headers, account, category)
        cookies = dict(client.cookies)

        def submit() -> dict[str, Any]:
            with TestClient(app) as other:
                other.cookies.update(cookies)
                response = other.post("/api/v1/imports/commit", headers=headers, json=body)
                assert response.status_code == 200, response.text
                return dict(response.json())

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(lambda _: submit(), range(2)))
        assert results[0]["results"][0]["operation_id"] == results[1]["results"][0]["operation_id"]
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "66.3087"


def test_grouped_fund_expense_preserves_coverage_and_full_batch_atomicity(
    postgres_database_settings: Settings,
) -> None:
    with TestClient(create_app(postgres_database_settings)) as client:
        client.post("/api/v1/setup", json=SETUP_PAYLOAD)
        headers = _headers(client)
        account = _account(client, headers, "Bank", "100")
        category = _category(client, headers, "Coffee", "expense")
        fund = client.post(
            "/api/v1/funds",
            headers=headers,
            json=dict(
                name="Food",
                allocation_percentage="50",
                initial_account_id=account,
                initial_amount="95",
                initial_occurred_on="2026-01-01",
            ),
        ).json()
        plan, body = _grouped_plan_request(client, headers, account, category, ("10", "20"))
        failed = client.post("/api/v1/imports/commit", headers=headers, json=body)
        assert failed.status_code == 409
        assert failed.json()["detail"]["code"] == "insufficient_free_balance"
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "100.0000"
        for entry in body["decisions"]:
            entry["operation"]["fund_id"] = fund["id"]
        # Fail AFTER the merged operation and its receipts were flushed.
        body.update(source("amount;description\n-10;Coffee\n-20;Coffee\n-1000;Impossible\n"))
        body["decisions"].append(decision(account, category, 4, "1000"))
        assert client.post("/api/v1/imports/commit", headers=headers, json=body).status_code == 409
        assert client.get("/api/v1/funds").json()[0]["total_balance"] == "95.0000"
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "100.0000"
        assert (
            client.get("/api/v1/scheduling/occurrences/" + plan["id"]).json()["status"] == "pending"
        )
        body["decisions"].pop()
        posted = client.post("/api/v1/imports/commit", headers=headers, json=body)
        assert posted.status_code == 200, posted.text
        assert client.get("/api/v1/funds").json()[0]["total_balance"] == "65.0000"
        assert client.get("/api/v1/accounts").json()[0]["balance"] == "70.0000"
        op = client.get("/api/v1/operations/" + posted.json()["results"][0]["operation_id"]).json()
        assert len(op["fund_movements"]) == 1
