// Static directory fixture. Keep the sample month independent of directory edits.
export function addSampleRules({ accounts, rules, categories }) {
  accounts.push(
    { id: '2', name: 'Наличные', archived: false },
    { id: '3', name: 'Счёт для накоплений', archived: false },
  );
  for (const name of [
    'Подписки',
    'Дом',
    'Транспорт',
    'Продукты',
    'Спорт',
    'Здоровье',
    'Образование',
    'Работа',
  ]) {
    categories.push({
      id: name,
      name,
      type: name === 'Работа' ? 'income' : 'expense',
      archived: false,
      parent_id: null,
    });
  }
  const baseCategory = ['Продукты', 'Транспорт', 'Дом', 'Дом', 'Продукты', 'Подписки', 'Работа'];
  for (const [index, rule] of rules.entries()) {
    rule.category_id = rule.category_name = baseCategory[index];
    if (rule.frequency !== 'weekly') rule.weekdays = null;
    if (index === 2) rule.active = false; // Internet on 9 December is still unresolved.
    if (index === 3) rule.start_on = '2026-12-07';
  }
  const samples = [
    ['Музыка', '299.00', 0, 'Подписки', 'monthly', 3],
    ['Музыка', '499.00', 1, 'Подписки', 'monthly', 17],
    ['Облачное хранилище', '249.00', 0, 'Подписки', 'monthly', 21],
    ['Аренда квартиры', '65000.00', 1, 'Дом', 'monthly', 1],
    ['Вода и отопление', '3670.50', 1, 'Дом', 'monthly', 9],
    ['Кофе', '210.00', 2, 'Продукты', 'daily', 1],
    ['Корм для кота', '1800.00', 0, 'Продукты', 'weekly', 3],
    ['Бассейн', '1000.00', 2, 'Спорт', 'weekly', 6],
    ['Урок английского', '2200.00', 0, 'Образование', 'weekly', 4],
    ['Генеральная уборка', '3850.00', 1, 'Дом', 'weekly', 5, 'shift'],
    ['Проездной', '3300.00', 0, 'Транспорт', 'monthly', 25],
    ['Страховка автомобиля', '23400.00', 1, 'Транспорт', 'yearly', 9],
    ['Домашний интернет', '750.00', 0, 'Дом', 'monthly', 6],
    ['Кино', '399.00', 1, 'Подписки', 'monthly', 18],
    ['Тренажёрный зал', '38000.00', 0, 'Спорт', 'yearly', 28],
    [
      'Курс испанского языка и разговорный клуб по выходным',
      '13200.00',
      0,
      'Образование',
      'monthly',
      6,
    ],
    ['Фонд ремонта', '5000.00', 1, null, 'monthly', 15],
    ['Пополнение накоплений', '15000.00', 0, null, 'monthly', 19],
    ['Аванс', '42000.00', 0, 'Работа', 'monthly', 5],
    ['Осмотр у стоматолога', '8500.00', 0, 'Здоровье', 'yearly', 20],
    ['Страхование жизни и здоровья всей семьи', '115239.1050', 1, 'Здоровье', 'yearly', 15],
    ['Покупки на рынке', '2400.00', 2, 'Продукты', 'weekly', 7],
    ['Доставка питьевой воды', '970.00', 1, 'Дом', 'weekly', 2],
    ['Мобильная связь', '480.00', 1, 'Подписки', 'monthly', 23],
    ['Электронные книги', '399.00', 0, 'Подписки', 'monthly', 11, 'off'],
    ['Музыка', '199.00', 0, 'Подписки', 'monthly', 2, 'off'],
    ['Фитнес', '2400.00', 1, 'Спорт', 'monthly', 25, 'off'],
    ['Уроки рисования', '1800.00', 2, 'Образование', 'weekly', 1, 'off'],
    ['Парковка', '5000.00', 0, 'Транспорт', 'monthly', 18, 'off'],
    ['Видеосервис', '590.00', 0, 'Подписки', 'monthly', 21, 'off'],
    ['Беговой клуб', '400.00', 2, 'Спорт', 'weekly', 7, 'off'],
    ['Курс фотографии', '6500.00', 1, 'Образование', 'monthly', 12, 'ended'],
    ['Летняя аренда велосипеда', '900.00', 2, 'Транспорт', 'weekly', 6, 'ended'],
  ];
  for (const [description, amount, account, category, frequency, day, mode] of samples) {
    const shift = mode === 'shift';
    rules.push({
      id: 'rule-' + rules.length,
      description,
      amount,
      account_id: String(account),
      account_name: accounts[account].name,
      type: category === null ? 'transfer' : category === 'Работа' ? 'income' : 'expense',
      destination_account_id: category ? null : '3',
      destination_account_name: category ? null : accounts[3].name,
      category_id: category,
      category_name: category,
      frequency,
      weekdays: frequency === 'weekly' ? [day] : null,
      start_on: '2026-06-' + String(day).padStart(2, '0'),
      end_on: mode === 'ended' ? '2026-09-30' : null,
      active: mode !== 'off',
      shift_future_on_postpone: shift,
      series_shift_days: shift ? 2 : 0,
      interval: shift ? 2 : 1,
      allocate_to_funds: false,
      version: 1,
    });
  }
}
