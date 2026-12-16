import { language } from '../../i18n/i18n';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FormGroup } from '@angular/forms';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';

import { SchedulingPage } from './scheduling';

const OCCURRENCE = {
  id: 'occurrence-1',
  rule_id: 'rule-1',
  scheduled_on: '2026-08-10',
  due_on: '2026-08-10',
  status: 'pending',
  manually_modified: false,
  series_shift_days: 0,
  preserve_from_series_shift: false,
  overdue: true,
  type: 'expense',
  amount: '12.5000',
  description: 'Интернет',
  account_id: 'account-1',
  account_name: 'Основной',
  destination_account_id: null,
  destination_account_name: null,
  category_id: 'category-1',
  category_name: 'Связь',
  allocate_to_funds: false,
  actual_operation_id: null,
  version: 1,
};

const RULE = {
  id: 'rule-1',
  type: 'expense',
  frequency: 'monthly',
  interval: 1,
  weekdays: null,
  start_on: '2026-08-10',
  end_on: null,
  amount: '12.5000',
  description: 'Интернет',
  account_id: 'account-1',
  account_name: 'Основной',
  destination_account_id: null,
  destination_account_name: null,
  category_id: 'category-1',
  category_name: 'Связь',
  allocate_to_funds: false,
  shift_future_on_postpone: true,
  series_shift_days: 0,
  active: true,
  version: 3,
};

interface SchedulingHarness {
  accounts: { set(value: object[]): void };
  categories: { set(value: object[]): void };

  ruleForm: FormGroup;
  canSaveRule(): boolean;
  submitRule(): void;
}

describe('SchedulingPage recurrence editor', () => {
  let http: HttpTestingController;
  let fixture: ComponentFixture<SchedulingPage>;
  let routeParams: Record<string, string>;

  beforeEach(async () => {
    localStorage.setItem('hermes-recent-accounts', JSON.stringify(['account-1']));
    localStorage.setItem('hermes-recent-categories-income', JSON.stringify(['category-income']));
    routeParams = {};
    await TestBed.configureTestingModule({
      imports: [SchedulingPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: { get: (key: string) => routeParams[key] ?? null },
            },
          },
        },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(SchedulingPage);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    language.set('ru');
    http.verify();
  });

  it.each([
    [1, '+1 day', '+1 день'],
    [2, '+2 days', '+2 дня'],
    [5, '+5 days', '+5 дней'],
    [-1, '-1 day', '-1 день'],
  ] as const)('localizes signed series shift %s in the list and editor', (days, en, ru) => {
    flushInitial([], [{ ...RULE, series_shift_days: days }]);
    language.set('en');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Series shift ' + en);
    const edit = [...fixture.nativeElement.querySelectorAll('button')].find(
      (b: HTMLButtonElement) => b.textContent.trim() === 'Edit',
    ) as HTMLButtonElement;
    edit.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]').textContent).toContain(
      'Current accumulated series shift: ' + en,
    );
    language.set('ru');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]').textContent).toContain(
      'Текущий накопленный сдвиг серии: ' + ru,
    );
  });

  it('submits selected weekdays, interval and a normalized decimal amount', () => {
    flushInitial([]);
    const page = fixture.componentInstance as unknown as SchedulingHarness;
    page.accounts.set([{ id: 'account-1', name: 'Main', archived: false }]);
    page.categories.set([
      {
        id: 'category-1',
        name: 'Salary',
        type: 'income',
        parent_id: null,
        archived: false,
      },
    ]);
    page.ruleForm.setValue({
      type: 'income',
      frequency: 'weekly',
      interval: 2,
      monday: true,
      tuesday: false,
      wednesday: false,
      thursday: false,
      friday: true,
      saturday: false,
      sunday: false,
      startOn: '2026-08-17',
      endOn: '2026-12-31',
      amount: '10,5 + 2.25',
      description: '',
      accountId: 'account-1',
      destinationAccountId: '',
      categoryId: 'category-1',
      allocateToFunds: false,
      shiftFutureOnPostpone: false,
    });
    expect(page.canSaveRule()).toBe(true);

    page.submitRule();
    const request = http.expectOne('/api/v1/scheduling/rules');
    expect(request.request.body.interval).toBe(2);
    expect(request.request.body.weekdays).toEqual([1, 5]);
    expect(request.request.body.amount).toBe('12.75');
    request.flush(RULE);
    http.expectOne('/api/v1/scheduling/rules').flush([RULE]);
    flushOccurrenceRequests([]);
  });

  it('rejects a weekly rule without days and a zero amount', () => {
    const page = fixture.componentInstance as unknown as SchedulingHarness;
    page.ruleForm.patchValue({
      type: 'income',
      frequency: 'weekly',
      interval: 1,
      startOn: '2026-08-17',
      amount: '0',
      accountId: 'account-1',
      categoryId: 'category-1',
    });
    expect(page.canSaveRule()).toBe(false);
  });

  it('uses the same searchable category hierarchy in the rule editor', () => {
    flushInitial([]);
    const page = fixture.componentInstance as unknown as SchedulingHarness;
    page.categories.set([
      {
        id: 'housing',
        name: 'Жильё',
        type: 'expense',
        parent_id: null,
        archived: false,
      },
      {
        id: 'utilities',
        name: 'Коммунальные услуги',
        type: 'expense',
        parent_id: 'housing',
        archived: false,
      },
      {
        id: 'archived',
        name: 'Старая аренда',
        type: 'expense',
        parent_id: 'housing',
        archived: true,
      },
    ]);
    clickButton('Добавить правило');
    setValue('.form-panel select[formControlName="type"]', 'expense');

    const combobox = fixture.nativeElement.querySelector(
      '.form-panel app-entity-combobox[formControlName="categoryId"]',
    ) as HTMLElement;
    const input = combobox.querySelector('input') as HTMLInputElement;
    input.value = 'жиль';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const options = [...combobox.querySelectorAll<HTMLElement>('[role="option"]')];
    expect(options.map((option) => option.dataset['optionId'])).toEqual(['housing', 'utilities']);
    expect(options[1].textContent).toContain('Жильё → Коммунальные услуги');
  });

  it('renders a signed monthly total with a visible overdue count', () => {
    flushInitial([OCCURRENCE]);
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('август 2026');
    const day = fixture.nativeElement.querySelector(
      '.calendar-day[aria-label="2026-08-10"]',
    ) as HTMLElement;
    expect(day.textContent).toContain('-12,50 ₽');
    expect(day.textContent).toContain('Просрочено · 1');
    expect(day.textContent).not.toContain('Интернет');
    expect(fixture.nativeElement.querySelector('.backlog .entry')).not.toBeNull();
  });

  it('opens every event for a day and routes a recurring occurrence to confirmation editing', () => {
    flushInitial(
      [
        OCCURRENCE,
        { ...OCCURRENCE, id: 'occurrence-2', description: 'Phone' },
        { ...OCCURRENCE, id: 'occurrence-3', description: 'Rent' },
      ],
      [RULE],
    );
    const date = fixture.nativeElement.querySelector('.calendar-day-date') as HTMLButtonElement;
    date.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.calendar-day-dialog-item')).toHaveLength(3);
    (fixture.nativeElement.querySelector('.modal-close') as HTMLButtonElement).click();
    fixture.detectChanges();

    date.click();
    fixture.detectChanges();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    (
      fixture.nativeElement.querySelector('.calendar-day-dialog-button') as HTMLButtonElement
    ).click();
    fixture.detectChanges();
    click('.editor .extra button');
    expect(navigate).toHaveBeenCalledWith(['/operations'], {
      queryParams: { occurrence: 'occurrence-1' },
    });
  });

  it('blocks a missing monthly date policy and submits an exact rule snapshot', () => {
    flushInitial([]);
    clickButton('Добавить правило');
    setValue('.form-panel select[formControlName="type"]', 'income');
    setValue('.form-panel input[formControlName="startOn"]', '2026-08-29');
    setValue('.form-panel input[formControlName="amount"]', '100.2500');
    setValue('.form-panel app-entity-combobox[formControlName="accountId"]', 'account-1');
    setValue('.form-panel app-entity-combobox[formControlName="categoryId"]', 'category-income');
    const submit = fixture.nativeElement.querySelector(
      '.form-panel button[type="submit"]',
    ) as HTMLButtonElement;
    expect(submit.disabled).toBe(false);
    submit.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.form-panel [role="alert"]')).not.toBeNull();

    setValue('.form-panel input[formControlName="startOn"]', '2026-08-28');
    expect(submit.disabled).toBe(false);
    fixture.nativeElement.querySelector('.form-panel form').dispatchEvent(new Event('submit'));
    const request = http.expectOne('/api/v1/scheduling/rules');
    expect(request.request.body).toMatchObject({
      type: 'income',
      frequency: 'monthly',
      interval: 1,
      weekdays: null,
      start_on: '2026-08-28',
      amount: '100.2500',
      account_id: 'account-1',
      category_id: 'category-income',
    });
    request.flush({});
    http.expectOne('/api/v1/scheduling/rules').flush([]);
    flushOccurrenceRequests([]);
  });

  it('persists the transfer-only fund allocation choice', () => {
    flushInitial([]);
    clickButton('Добавить правило');
    setValue('.form-panel select[formControlName="type"]', 'transfer');
    setValue('.form-panel input[formControlName="startOn"]', '2026-08-12');
    setValue('.form-panel input[formControlName="amount"]', '100');
    setValue('.form-panel app-entity-combobox[formControlName="accountId"]', 'account-1');
    const destination = fixture.nativeElement.querySelector(
      '.form-panel app-entity-combobox[formControlName="destinationAccountId"]',
    ) as HTMLElement;
    const destinationSearch = destination.querySelector('input') as HTMLInputElement;
    destinationSearch.value = 'Накоп';
    destinationSearch.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (destination.querySelector('[data-option-id="account-2"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    const allocation = fixture.nativeElement.querySelector(
      '.form-panel input[formControlName="allocateToFunds"]',
    ) as HTMLInputElement;
    allocation.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Будут использованы проценты активных фондов на момент подтверждения операции.',
    );

    fixture.nativeElement.querySelector('.form-panel form').dispatchEvent(new Event('submit'));
    const request = http.expectOne('/api/v1/scheduling/rules');
    expect(request.request.body).toMatchObject({
      type: 'transfer',
      account_id: 'account-1',
      destination_account_id: 'account-2',
      category_id: null,
      allocate_to_funds: true,
    });
    request.flush({});
    http.expectOne('/api/v1/scheduling/rules').flush([]);
    flushOccurrenceRequests([]);
  });

  it('keeps long allocation choices aligned with natural checkbox sizing', () => {
    flushInitial([]);
    clickButton('Добавить правило');

    const checkbox = fixture.nativeElement.querySelector(
      '.allocation-choice input[formControlName="shiftFutureOnPostpone"]',
    ) as HTMLInputElement;
    const label = checkbox.closest('label') as HTMLLabelElement;
    const choice = checkbox.closest('.allocation-choice') as HTMLElement;
    const checkboxStyle = getComputedStyle(checkbox);

    expect(checkboxStyle.flexShrink).toBe('0');
    expect(checkboxStyle.paddingTop).toBe('0px');
    expect(checkboxStyle.paddingRight).toBe('0px');
    expect(getComputedStyle(label).alignItems).toBe('flex-start');
    expect(getComputedStyle(choice).minWidth).toBe('0px');
  });

  it('keeps a chosen past date after rejection and blocks a future fact', () => {
    flushInitial([{ ...OCCURRENCE, source_kind: 'one_off', rule_id: null }]);
    openFact();
    const input = fixture.nativeElement.querySelector('#plan-date') as HTMLInputElement;
    expect(input.value).toBe('2026-08-10');
    setValue('#plan-date', '2099-01-01');
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (b: HTMLButtonElement) => b.classList.contains('save-edit'),
    ) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    http.expectNone('/api/v1/scheduling/occurrences/occurrence-1/confirm');
    setValue('#plan-date', '2026-08-09');
    button.click();
    const request = http.expectOne('/api/v1/scheduling/occurrences/occurrence-1/confirm');
    expect(request.request.body.occurred_on).toBe('2026-08-09');
    request.flush(
      { detail: { code: 'insufficient_balance' } },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();
    expect(input.value).toBe('2026-08-09');
  });

  it('quick confirmation posts the occurrence version and refreshes both views', () => {
    flushInitial([OCCURRENCE]);
    openFact();
    click('.save-edit');
    const request = http.expectOne('/api/v1/scheduling/occurrences/occurrence-1/confirm');
    expect(request.request.body).toEqual({
      version: 1,
      amount: '12.5000',
      occurred_on: '2026-08-10',
    });
    request.flush({ ...OCCURRENCE, status: 'confirmed', actual_operation_id: 'operation-1' });
    flushOccurrenceRequests([]);
  });

  it('allows correcting only the confirmed occurrence amount', () => {
    flushInitial([OCCURRENCE]);
    expect(fixture.nativeElement.querySelector('#plan-amount')).toBeNull();
    openFact();
    expect((fixture.nativeElement.querySelector('#plan-amount') as HTMLInputElement).value).toBe(
      '12,50',
    );
    setValue('#plan-amount', '12000 + 345,75');
    const amountInput = fixture.nativeElement.querySelector('#plan-amount') as HTMLInputElement;
    amountInput.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(amountInput.value).toBe('12 345,75');
    click('.save-edit');
    const request = http.expectOne('/api/v1/scheduling/occurrences/occurrence-1/confirm');
    expect(request.request.body).toEqual({
      version: 1,
      amount: '12345.75',
      occurred_on: '2026-08-10',
    });
    request.flush({ ...OCCURRENCE, amount: '12345.7500', status: 'confirmed' });
    flushOccurrenceRequests([]);
  });

  it('keeps a partial confirmation amount while the field is being edited', () => {
    flushInitial([OCCURRENCE]);
    openFact();
    const amountInput = fixture.nativeElement.querySelector('#plan-amount') as HTMLInputElement;

    amountInput.focus();
    setValue('#plan-amount', '12,');
    fixture.detectChanges();

    expect(amountInput.value).toBe('12,');
    click('.save-edit');
    http.expectNone('/api/v1/scheduling/occurrences/occurrence-1/confirm');
  });

  it('shows one exact signed total for a busy day and exposes every occurrence on demand', () => {
    const occurrences = Array.from({ length: 5 }, (_, index) => ({
      ...OCCURRENCE,
      id: `occurrence-${index + 1}`,
      description: `Событие ${index + 1}`,
    }));
    flushInitial(occurrences);

    const day = fixture.nativeElement.querySelector(
      '.calendar-day[aria-label="2026-08-10"]',
    ) as HTMLElement;
    expect(day.querySelectorAll('.calendar-day-summary')).toHaveLength(1);
    expect(day.textContent).toContain('-62,50 ₽');
    expect(day.querySelector('.calendar-day-summary')?.classList.contains('negative')).toBe(true);
    const date = day.querySelector('.calendar-day-date') as HTMLButtonElement;

    date.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.calendar-day-dialog-item')).toHaveLength(5);
  });

  it('leaves the summary empty for zero net flow and transfers', () => {
    flushInitial([
      { ...OCCURRENCE, type: 'income', amount: '12.5000' },
      { ...OCCURRENCE, id: 'occurrence-2', type: 'expense', amount: '12.5000' },
      { ...OCCURRENCE, id: 'occurrence-3', type: 'transfer', amount: '800.0000' },
    ]);

    const day = fixture.nativeElement.querySelector(
      '.calendar-day[aria-label="2026-08-10"]',
    ) as HTMLElement;
    expect(day.querySelector('.calendar-day-summary')).toBeNull();
    expect(day.querySelector('.calendar-day-date')).not.toBeNull();
  });

  it('keeps confirmed occurrences in the day details without counting them in its summary', () => {
    flushInitial([
      { ...OCCURRENCE, type: 'income', amount: '20.0000' },
      {
        ...OCCURRENCE,
        id: 'occurrence-2',
        status: 'confirmed',
        overdue: false,
        type: 'income',
        amount: '100.0000',
        actual_operation_id: 'operation-1',
      },
    ]);

    const day = fixture.nativeElement.querySelector(
      '.calendar-day[aria-label="2026-08-10"]',
    ) as HTMLElement;
    expect(day.textContent).toContain('+20,00 ₽');
    expect(day.textContent).not.toContain('+120,00 ₽');

    (day.querySelector('.calendar-day-date') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.confirmed-link')).not.toBeNull();
  });

  it('groups attention items by due date without repeating the date', () => {
    flushInitial([OCCURRENCE, { ...OCCURRENCE, id: 'occurrence-2', description: 'Телефон' }]);

    expect(fixture.nativeElement.querySelectorAll('.days')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('.days button')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('.backlog .entry')).toHaveLength(2);
  });

  it('explains and submits an enabled series shift with the rule version', () => {
    flushInitial([OCCURRENCE], [RULE]);
    click('.move');
    setValue('#plan-date', '2026-08-14');
    expect(fixture.nativeElement.textContent).toContain(
      'следующие нетронутые события сдвинутся на +4 дня.',
    );
    clickButton('Перенести серию');
    const request = http.expectOne('/api/v1/scheduling/occurrences/occurrence-1/postpone');
    expect(request.request.body).toEqual({
      version: 1,
      due_on: '2026-08-14',
      rule_version: 3,
    });
    request.flush({
      ...OCCURRENCE,
      due_on: '2026-08-14',
      status: 'postponed',
      manually_modified: true,
      series_shift_days: 4,
      version: 2,
      series_shift_applied: true,
      shift_days: 4,
      shifted_occurrences: 2,
      preserved_occurrences: 3,
      rule_version: 4,
    });
    http
      .expectOne('/api/v1/scheduling/rules')
      .flush([{ ...RULE, series_shift_days: 4, version: 4 }]);
    flushOccurrenceRequests([]);
    expect(fixture.nativeElement.textContent).toContain('Обновлено следующих событий: 2');
    expect(fixture.nativeElement.textContent).toContain('сохранено исключений: 3');
  });

  it('does not couple a single-occurrence postpone to the rule version', () => {
    flushInitial([OCCURRENCE], [{ ...RULE, shift_future_on_postpone: false }]);
    click('.move');
    setValue('#plan-date', '2026-08-14');
    click('.save-edit');
    const request = http.expectOne('/api/v1/scheduling/occurrences/occurrence-1/postpone');
    expect(request.request.body).toEqual({ version: 1, due_on: '2026-08-14' });
    request.flush({
      ...OCCURRENCE,
      due_on: '2026-08-14',
      status: 'postponed',
      manually_modified: true,
      series_shift_days: 4,
      version: 2,
      series_shift_applied: false,
      shift_days: 4,
      shifted_occurrences: 0,
      preserved_occurrences: 0,
      rule_version: 3,
    });
    http
      .expectOne('/api/v1/scheduling/rules')
      .flush([{ ...RULE, shift_future_on_postpone: false }]);
    flushOccurrenceRequests([]);
  });

  it('labels an automatically cancelled occurrence preserved by a series shift', () => {
    flushInitial([
      {
        ...OCCURRENCE,
        status: 'cancelled',
        overdue: false,
        preserve_from_series_shift: true,
      },
    ]);

    (fixture.nativeElement.querySelector('.calendar-day-date') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Сохранено при сдвиге серии');
  });

  it('makes automatic fund allocation explicit at confirmation', () => {
    flushInitial([
      {
        ...OCCURRENCE,
        type: 'transfer',
        category_id: null,
        category_name: null,
        destination_account_id: 'account-2',
        destination_account_name: 'Накопительный',
        allocate_to_funds: true,
      },
    ]);

    openFact();
    expect(fixture.nativeElement.textContent).toContain(
      'После перевода сумма распределится по процентам активных фондов.',
    );
    const action = [...fixture.nativeElement.querySelectorAll('button')].find(
      (button: HTMLButtonElement) => button.textContent.trim() === 'Перевести и распределить',
    );
    expect(action).toBeDefined();
  });

  it('loads every page of the grid and keeps today visible beyond the first backlog page', () => {
    fixture.detectChanges();
    flushMaterializationAndReferences();
    const firstPage = http.expectOne(
      (request) =>
        request.url === '/api/v1/scheduling/occurrences' &&
        request.params.has('due_from') &&
        request.params.get('page') === '1',
    );
    firstPage.flush({ items: [OCCURRENCE], page: 1, page_size: 1, total: 2 });
    http
      .expectOne(
        (request) =>
          request.url === '/api/v1/scheduling/occurrences' &&
          request.params.has('due_from') &&
          request.params.get('page') === '2',
      )
      .flush({
        items: [{ ...OCCURRENCE, id: 'occurrence-2', due_on: '2026-08-12' }],
        page: 2,
        page_size: 1,
        total: 2,
      });
    http
      .expectOne(
        (request) =>
          request.url === '/api/v1/scheduling/occurrences' &&
          request.params.getAll('status')?.length === 2,
      )
      .flush({ items: [OCCURRENCE], page: 1, page_size: 1, total: 2 });
    http
      .expectOne((req) => req.params.get('page') === '2' && req.params.has('status'))
      .flush({
        items: [{ ...OCCURRENCE, id: 'today', overdue: false, due_on: '2026-08-11' }],
        page: 2,
        page_size: 1,
        total: 2,
      });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.calendar-day-summary')).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.today .due')).toHaveLength(1);
    expect(fixture.nativeElement.querySelectorAll('.backlog .entry')).toHaveLength(1);
  });

  it('links a confirmed calendar snapshot to its exact actual operation', () => {
    flushInitial([
      { ...OCCURRENCE, status: 'confirmed', overdue: false, actual_operation_id: 'operation-1' },
    ]);
    (fixture.nativeElement.querySelector('.calendar-day-date') as HTMLButtonElement).click();
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('.confirmed-link') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toContain('/operations?focus=operation-1');
    expect(link.textContent).toContain('Подтверждено');
  });

  it('opens the month and exact occurrence requested by forecast drill-down', () => {
    routeParams = { month: '2026-09', focus: 'occurrence-1' };
    fixture.detectChanges();
    flushMaterializationAndReferences();
    http
      .expectOne(
        (request) =>
          request.url === '/api/v1/scheduling/occurrences' &&
          request.params.get('due_from') === '2026-08-31' &&
          request.params.get('due_to') === '2026-10-11',
      )
      .flush({
        items: [{ ...OCCURRENCE, due_on: '2026-09-10', overdue: false }],
        page: 1,
        page_size: 367,
        total: 1,
      });
    http
      .expectOne(
        (request) =>
          request.url === '/api/v1/scheduling/occurrences' &&
          request.params.getAll('status')?.length === 2,
      )
      .flush({ items: [], page: 1, page_size: 12, total: 0 });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('сентябрь 2026');
    expect(fixture.nativeElement.querySelector('#occurrence-occurrence-1')).not.toBeNull();
  });

  it('explains an archived reference and blocks saving an active rule with it', () => {
    fixture.detectChanges();
    http.expectOne('/api/v1/scheduling/materialize').flush({
      horizon_from: '2026-08-11',
      horizon_to: '2027-08-11',
      created: 0,
      updated: 0,
      cancelled: 0,
    });
    http
      .expectOne('/api/v1/accounts')
      .flush([{ id: 'account-1', name: 'Основной', archived: true }]);
    http
      .expectOne('/api/v1/categories')
      .flush([{ id: 'category-1', name: 'Связь', type: 'expense', archived: false }]);
    http.expectOne('/api/v1/settings').flush({ base_currency: 'RUB' });
    http.expectOne('/api/v1/scheduling/rules').flush([
      {
        id: 'rule-1',
        type: 'expense',
        frequency: 'monthly',
        interval: 1,
        weekdays: null,
        start_on: '2026-08-11',
        end_on: null,
        amount: '12.5000',
        description: 'Интернет',
        account_id: 'account-1',
        account_name: 'Основной',
        destination_account_id: null,
        destination_account_name: null,
        category_id: 'category-1',
        category_name: 'Связь',
        active: true,
        version: 1,
      },
    ]);
    flushOccurrenceRequests([]);
    clickButton('Изменить');
    const selectedAccount = fixture.nativeElement.querySelector(
      '.form-panel app-entity-combobox[formControlName="accountId"] input',
    ) as HTMLInputElement;
    const submit = fixture.nativeElement.querySelector(
      '.form-panel button[type="submit"]',
    ) as HTMLButtonElement;
    expect(selectedAccount.value).toBe('Основной');
    selectedAccount.dispatchEvent(new Event('focus'));
    fixture.detectChanges();
    expect(
      (
        fixture.nativeElement.querySelector(
          '.form-panel [data-option-id="account-1"]',
        ) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
    expect(submit.disabled).toBe(false);
    submit.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.form-panel [role="alert"]')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain(
      'Для активного правила выберите действующие счёт и категорию',
    );
  });

  function click(selector: string) {
    fixture.nativeElement.querySelector(selector).click();
    fixture.detectChanges();
  }
  function openFact() {
    click('.edit-row');
    click('.mode button:last-child');
  }
  it('reviews exact versions across days, keeps selection on back and isolates a single row', () => {
    flushInitial([{ ...OCCURRENCE, id: 'earlier', due_on: '2026-08-09', version: 7 }, OCCURRENCE]);
    click('.bulk input');
    click('.days button:last-child');
    click('.choose input');
    click('.quick');
    expect(fixture.nativeElement.querySelectorAll('.check-row')).toHaveLength(1);
    click('.final .secondary');
    click('.inspect');
    expect(fixture.nativeElement.querySelectorAll('.check-row')).toHaveLength(2);
    click('.apply');
    const req = http.expectOne('/api/v1/scheduling/occurrences/cancel-overdue');
    expect(req.request.body).toEqual({
      items: [
        { id: 'earlier', version: 7 },
        { id: 'occurrence-1', version: 1 },
      ],
    });
    req.flush(null, { status: 204, statusText: 'No Content' });
    flushOccurrenceRequests([]);
    expect(fixture.nativeElement.querySelector('.backlog .days')).toBeNull();
  });
  it('clears a stale cancellation review without automatically retrying', () => {
    flushInitial([OCCURRENCE]);
    click('.bulk input');
    click('.inspect');
    click('.apply');
    http
      .expectOne('/api/v1/scheduling/occurrences/cancel-overdue')
      .flush({ detail: { code: 'scheduling_conflict' } }, { status: 409, statusText: 'Conflict' });
    http.expectOne('/api/v1/scheduling/rules').flush([]);
    flushOccurrenceRequests([{ ...OCCURRENCE, version: 2 }]);
    expect(fixture.nativeElement.querySelector('.choose input').checked).toBe(false);
    expect(fixture.nativeElement.querySelector('.apply')).toBeNull();
  });
  it('changes the planned amount without a posting or a series shift', () => {
    flushInitial([OCCURRENCE], [RULE]);
    click('.choose input');
    click('.edit-row');
    setValue('#plan-amount', '199,6701');
    click('.save-edit');
    const req = http.expectOne('/api/v1/scheduling/occurrences/occurrence-1/postpone');
    expect(req.request.body).toEqual({ version: 1, due_on: OCCURRENCE.due_on, amount: '199.6701' });
    req.flush({ ...OCCURRENCE, version: 2, series_shift_applied: false });
    http.expectOne('/api/v1/scheduling/rules').flush([RULE]);
    flushOccurrenceRequests([{ ...OCCURRENCE, version: 2, amount: '199.6701' }]);
    expect(fixture.nativeElement.querySelector('.choose input').checked).toBe(false);
  });
  it('separates ended and disabled rules and restores the flat page after grouping', () => {
    flushInitial(
      [],
      [
        ...Array.from({ length: 8 }, (_, i) => ({
          ...RULE,
          id: 'r' + i,
          description: 'ABC ' + i,
          frequency: i === 7 ? 'daily' : 'monthly',
          end_on: '2026-08-11',
        })),
        { ...RULE, id: 'off', active: false },
        { ...RULE, id: 'past', end_on: '2026-08-10' },
      ],
    );
    const rows = () => fixture.nativeElement.querySelectorAll('.rule-row');
    expect(rows()).toHaveLength(6);
    click('.pager button:last-child');
    expect(rows()).toHaveLength(2);
    click('.frequency-switch');
    expect(rows()).toHaveLength(6);
    click('.frequencies button:last-child');
    expect(rows()).toHaveLength(1);
    click('.frequency-switch');
    expect(rows()).toHaveLength(2);
    setValue('.search input', 'abc 3');
    expect(rows()).toHaveLength(1);
    click('.tabs button:nth-child(2)');
    expect(rows()).toHaveLength(0);
    setValue('.search input', '');
    expect(rows()[0].dataset.rule).toBe('off');
    click('.tabs button:last-child');
    expect(rows()[0].dataset.rule).toBe('past');
  });
  function flushInitial(occurrences: object[], rules: object[] = []): void {
    fixture.detectChanges();
    flushMaterializationAndReferences(rules);
    flushOccurrenceRequests(occurrences);
  }

  function flushMaterializationAndReferences(rules: object[] = []): void {
    http.expectOne('/api/v1/scheduling/materialize').flush({
      horizon_from: '2026-08-11',
      horizon_to: '2027-08-11',
      created: 0,
      updated: 0,
      cancelled: 0,
    });
    http.expectOne('/api/v1/accounts').flush([
      { id: 'account-1', name: 'Основной', archived: false },
      { id: 'account-2', name: 'Накопительный', archived: false },
    ]);
    http.expectOne('/api/v1/categories').flush([
      {
        id: 'category-1',
        name: 'Связь',
        type: 'expense',
        parent_id: null,
        archived: false,
      },
      {
        id: 'category-income',
        name: 'Зарплата',
        type: 'income',
        parent_id: null,
        archived: false,
      },
    ]);
    http.expectOne('/api/v1/settings').flush({ base_currency: 'RUB' });
    http.expectOne('/api/v1/scheduling/rules').flush(rules);
  }

  function flushOccurrenceRequests(occurrences: object[]): void {
    http
      .expectOne(
        (request) =>
          request.url === '/api/v1/scheduling/occurrences' && request.params.has('due_from'),
      )
      .flush({ items: occurrences, page: 1, page_size: 367, total: occurrences.length });
    http
      .expectOne(
        (request) =>
          request.url === '/api/v1/scheduling/occurrences' &&
          request.params.getAll('status')?.length === 2,
      )
      .flush({ items: occurrences, page: 1, page_size: 12, total: occurrences.length });
    fixture.detectChanges();
  }

  function setValue(selector: string, value: string): void {
    const control = fixture.nativeElement.querySelector(selector) as HTMLInputElement;
    if (control.tagName === 'APP-ENTITY-COMBOBOX') {
      const input = control.querySelector('input') as HTMLInputElement;
      input.value = '';
      input.dispatchEvent(new Event('input'));
      input.dispatchEvent(new Event('focus'));
      fixture.detectChanges();
      (control.querySelector(`[data-option-id="${value}"]`) as HTMLButtonElement).click();
      fixture.detectChanges();
      return;
    }
    control.value = value;
    control.dispatchEvent(new Event('input'));
    control.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function clickButton(label: string): void {
    const button = [...fixture.nativeElement.querySelectorAll('button')].find(
      (item: HTMLButtonElement) => item.textContent.trim() === label,
    ) as HTMLButtonElement;
    button.click();
    fixture.detectChanges();
  }
});
