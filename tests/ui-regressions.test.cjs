const { stubModule } = require('./register.cjs');
const { test, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { create, act } = require('react-test-renderer');
const { portfolio, money } = require('./fixtures/ui-data.ts');

const h = React.createElement;
const noop = () => {};
global.window = { addEventListener() {}, removeEventListener() {} };
global.setInterval = () => 1;
global.clearInterval = noop;
let pendingRead;
let isDemo = false;
let rendered;
stubModule('../app/actions.ts', {
  checkDatabaseStatus: async () => ({ configured: true, initialized: true, isDemo }),
  getPortfolioData: async () => portfolio,
  getMoneyManagerData: async () => { if (pendingRead) await pendingRead; return money; },
});
stubModule('next/link', { __esModule: true, default: ({ children, ...props }) => h('a', props, children) });
stubModule('../components/ui/CountUp.tsx', { CountUp: ({ end, prefix = '' }) => `${prefix}${end}` });
stubModule('../components/ui/DecryptedText.tsx', { DecryptedText: ({ text }) => text });
stubModule('../components/ui/ModalPortal.tsx', { ModalPortal: ({ children }) => children });
const chartStubs = Object.fromEntries(['PieChart', 'Pie', 'Cell', 'ResponsiveContainer', 'Tooltip'].map((name) =>
  [name, ({ children }) => children || null]));
stubModule('recharts', chartStubs);

const Home = require('../app/page.tsx').default;
const { AppWorkspace } = require('../components/layout/AppWorkspace.tsx');
const { AppShell } = require('../components/layout/AppShell.tsx');
const { CommandPalette } = require('../components/CommandPalette.tsx');
const { MoneyManager } = require('../components/MoneyManager.tsx');
const { MoneyActivityList } = require('../components/MoneyManager/MoneyActivityList.tsx');
const { AddMoneyModal } = require('../components/MoneyManager/AddMoneyModal.tsx');
const { AllocationChart } = require('../components/AllocationChart.tsx');
const { TotalBalanceCard } = require('../components/TotalBalanceCard.tsx');
const { WorkspaceModeProvider } = require('../components/WorkspaceMode.tsx');
const { WorkspaceTabs } = require('../components/ui/WorkspaceTabs.tsx');
const { AccountList } = require('../components/MoneyManager/AccountList.tsx');
const { AutoDebitPanel } = require('../components/MoneyManager/AutoDebitPanel.tsx');

afterEach(() => {
  if (rendered) act(() => rendered.unmount());
  rendered = null;
  pendingRead = undefined;
  isDemo = false;
});

const mountHome = async () => {
  delete process.env.NEXT_PUBLIC_APP_PASSWORD;
  await act(async () => { rendered = create(h(Home)); });
  await act(async () => rendered.root.findByType('input').props.onChange({ target: { value: 'admin' } }));
  await act(async () => rendered.root.findByType('form').props.onSubmit({ preventDefault: noop }));
};
const workspace = () => rendered.root.findByType(AppWorkspace);
const runAction = async (action) => act(async () => rendered.root.findByType(CommandPalette).props.onRunAction(action));
const text = (node) => typeof node === 'string' ? node : (node?.children || []).map(text).join(' ');

test('search Add Transaction opens the real form after switching modules and on repeated requests', async () => {
  await mountHome();
  await act(async () => workspace().props.onSelectModule('investment'));
  assert.equal(rendered.root.findAllByType(MoneyManager).length, 0);
  await runAction('add_transaction');
  assert.equal(workspace().props.activeModule, 'manager');
  assert.equal(workspace().props.addTransactionRequested, false);
  assert.equal(rendered.root.findByType(AddMoneyModal).props.isOpen, true);
  await act(async () => rendered.root.findByType(AddMoneyModal).props.onClose());
  await runAction('add_transaction');
  assert.equal(rendered.root.findByType(AddMoneyModal).props.isOpen, true);
});

test('a queued search request is consumed only after the data and manager are ready', async () => {
  let finishRead;
  pendingRead = new Promise((resolve) => { finishRead = resolve; });
  await mountHome();
  await runAction('add_transaction');
  assert.equal(workspace().props.addTransactionRequested, true);
  assert.equal(rendered.root.findAllByType(MoneyManager).length, 0);
  await act(async () => finishRead());
  assert.equal(workspace().props.addTransactionRequested, false);
  assert.equal(rendered.root.findByType(AddMoneyModal).props.isOpen, true);
});

test('unmounting MoneyManager unregisters its add handler', async () => {
  const handlers = [];
  await act(async () => { rendered = create(h(MoneyManager, {
    data: money, loading: false, onRefresh: noop, registerAddHandler: (handler) => handlers.push(handler),
  })); });
  assert.equal(typeof handlers.at(-1), 'function');
  act(() => rendered.unmount());
  rendered = null;
  assert.equal(handlers.at(-1), null);
});

test('read-only search never queues a transaction form', async () => {
  isDemo = true;
  await mountHome();
  await runAction('add_transaction');
  assert.equal(workspace().props.addTransactionRequested, false);
  assert.equal(rendered.root.findByType(AddMoneyModal).props.isOpen, false);
});

test('asset search selects Invest from Cash Flow', async () => {
  await mountHome();
  await act(async () => workspace().props.onOpenSearch());
  const result = rendered.root.findByType(CommandPalette).findAllByType('button')
    .find((button) => text(button).includes('AAPL'));
  await act(async () => result.props.onClick());
  assert.equal(workspace().props.activeModule, 'investment');
  assert.equal(rendered.root.findByType(CommandPalette).props.isOpen, false);
});

test('investment privacy masks allocation values, chart proportions and concentration independently of money', async () => {
  await mountHome();
  await act(async () => {
    workspace().props.onSelectModule('investment');
    workspace().props.onToggleHideInvestments();
  });
  const chart = rendered.root.findByType(AllocationChart);
  assert.equal(chart.props.hideValues, true);
  assert.doesNotMatch(text(chart), /\$5,000|\$2,500|66\.7%|33\.3%/);
  assert.equal(chart.findAllByProps({ className: 'workspace-allocation-bar' }).length, 0);
  const story = rendered.root.findByProps({ className: 'workspace-concentration' });
  assert.doesNotMatch(text(story), /\d+\.\d+%/);
  assert.equal(workspace().props.hideBalance, false);
  assert.equal(rendered.root.findAllByType(TotalBalanceCard).length, 0, 'Invest does not show the MYR money balance');
  await act(async () => workspace().props.onToggleHideInvestments());
  assert.match(text(rendered.root.findByType(AllocationChart)), /\$5,000/);
  assert.match(text(story), /33\.3%/);
  assert.equal(chart.findAllByProps({ className: 'workspace-allocation-bar' }).length, 1);
});

test('Cash Flow tabs retain filters and expose accounts and recurring rule controls', async () => {
  await mountHome();
  await act(async () => workspace().props.onSelectModule('manager'));
  const activity = () => rendered.root.findByType(MoneyActivityList);
  await act(async () => activity().props.onSetFilters({ type: 'Expense', account: 'Bank', startDate: '', endDate: '' }));
  const tabs = () => rendered.root.findByType(WorkspaceTabs);
  await act(async () => tabs().props.onChange('accounts'));
  assert.equal(rendered.root.findByType(AccountList).props.accounts, money.accounts);
  assert.equal(rendered.root.findAllByType(MoneyActivityList).length, 0);
  await act(async () => workspace().props.onToggleHideBalance());
  assert.equal(rendered.root.findByType(AccountList).props.hideValues, true);
  await act(async () => tabs().props.onChange('auto'));
  assert.equal(rendered.root.findByType(AutoDebitPanel).props.hideValues, true);
  await act(async () => tabs().props.onChange('activity'));
  assert.equal(activity().props.filters.type, 'Expense');
  assert.equal(activity().props.filters.account, 'Bank');
});

test('only Cash Flow and Invest are available in navigation and search, with Cash Flow as home', async () => {
  await mountHome();
  assert.equal(workspace().props.activeModule, 'manager');
  const nav = rendered.root.findByProps({ className: 'workspace-nav-items' });
  assert.deepEqual(nav.findAllByType('button').map(button => button.props.title), ['Cash Flow', 'Invest']);
  const palette = rendered.root.findByType(CommandPalette);
  const modules = palette.props.searchItems.filter(item => item.type === 'module');
  assert.deepEqual(modules.map(item => item.module), ['manager', 'investment']);
  assert.deepEqual(modules.map(item => item.name), ['Cash Flow', 'Invest']);
  assert.ok(modules[0].keywords.includes('money'));
  assert.doesNotMatch(JSON.stringify(palette.props.searchItems), /funding|overview/i);
  await act(async () => workspace().props.onSelectModule('investment'));
  assert.equal(rendered.root.findByType(AppShell).props.primaryActionLabel, 'Add trade');
  await act(async () => rendered.root.findByProps({ 'aria-label': 'AssetManager home' }).props.onClick());
  assert.equal(workspace().props.activeModule, 'manager');
});

test('search opens Cash Flow from Invest', async () => {
  await mountHome();
  await act(async () => {
    workspace().props.onSelectModule('investment');
    workspace().props.onOpenSearch();
  });
  const palette = rendered.root.findByType(CommandPalette);
  await act(async () => palette.findByType('input').props.onChange({ target: { value: 'cash flow' } }));
  const item = palette.findAllByType('button').find(button => text(button).includes('Cash Flow'));
  await act(async () => item.props.onClick());
  assert.equal(workspace().props.activeModule, 'manager');
  assert.equal(rendered.root.findByType(AppShell).props.primaryActionLabel, 'Add transaction');
});

test('workspace tabs support arrow keys, Home and End with one keyboard tab stop', async () => {
  let selected;
  let focused;
  const items = [{ value: 'first', label: 'First' }, { value: 'second', label: 'Second' }];
  await act(async () => { rendered = create(h(WorkspaceTabs, { id: 'test', label: 'Views', value: 'first', items, onChange: (value) => { selected = value; } })); });
  const buttons = rendered.root.findAllByType('button');
  assert.deepEqual(buttons.map((button) => button.props.tabIndex), [0, -1]);
  const press = (index, key) => buttons[index].props.onKeyDown({
    key, preventDefault: noop, currentTarget: { parentElement: { children: items.map((_, i) => ({ focus: () => { focused = i; } })) } },
  });
  press(0, 'ArrowLeft');
  assert.equal(selected, 'second');
  assert.equal(focused, 1);
  press(1, 'Home');
  assert.equal(selected, 'first');
  press(0, 'End');
  assert.equal(selected, 'second');
});

test('a single ordinary transfer exposes editing, deletion and full history', async () => {
  const transaction = money.transactions[0];
  let edited;
  let deleted;
  let historyOpened = false;
  await act(async () => { rendered = create(h(WorkspaceModeProvider, { value: false }, h(MoneyActivityList, {
    filteredTransactions: [transaction], filters: { type: 'All', account: 'All', startDate: '', endDate: '' },
    accounts: money.accounts, onToggleFilters: noop, onSetFilters: noop, onClearFilters: noop,
    onEdit: (tx) => { edited = tx; }, onDelete: (tx) => { deleted = tx; },
    onViewAll: () => { historyOpened = true; }, displayValue: String,
    getCategoryStyles: () => ({}), getTransactionDisplay: () => ({}),
  }))); });
  for (const label of ['Edit transaction', 'Delete transaction']) {
    const button = rendered.root.findByProps({ 'aria-label': label });
    assert.equal(button.props.disabled, false);
    assert.equal(button.parent.props.className, 'flex gap-1');
    await act(async () => button.props.onClick());
  }
  const history = rendered.root.findAllByType('button').find((button) => text(button).includes('View all'));
  await act(async () => history.props.onClick());
  assert.equal(edited, transaction);
  assert.equal(deleted, transaction);
  assert.equal(historyOpened, true);
});

test('normal Add and command Add share the mounted manager form', async () => {
  await mountHome();
  await act(async () => workspace().props.onSelectModule('manager'));
  await act(async () => rendered.root.findByType(AppShell).props.onPrimaryAction());
  assert.equal(rendered.root.findByType(AddMoneyModal).props.isOpen, true);
});

test('Cash Flow privacy hides payment differences and can be toggled independently of Invest', async () => {
  await mountHome();
  const shell = () => rendered.root.findByType(AppShell);
  assert.match(text(shell()), /Unpaid card purchases/);
  await act(async () => shell().props.onTogglePrivacy());
  assert.equal(workspace().props.hideBalance, true);
  assert.equal(workspace().props.hideInvestments, false);
  assert.doesNotMatch(text(shell()), /Unpaid card purchases|100\.00|200\.00|1,300\.00/);
  await act(async () => shell().props.onTogglePrivacy());
  assert.equal(workspace().props.hideBalance, false);
});

test('Cash Flow card and activity controls open existing details and edit flows', async () => {
  await mountHome();
  await act(async () => rendered.root.findByProps({ 'aria-label': 'View cards' }).props.onClick());
  assert.ok(rendered.root.findByProps({ 'aria-label': 'Unpaid card balances' }));
  await act(async () => rendered.root.findByProps({ 'aria-label': 'Close card details' }).props.onClick());
  await act(async () => rendered.root.findByType(MoneyActivityList).props.onEdit(money.transactions[0]));
  assert.equal(rendered.root.findByType(AddMoneyModal).props.initialData.id, 'transfer');
  assert.equal(rendered.root.findByType(AddMoneyModal).props.isOpen, true);
});

test('All dates includes older months in transaction history', async () => {
  const older = { ...money.transactions[0], id: 'older', date: '2000-01-01' };
  await act(async () => { rendered = create(h(MoneyManager, {
    data: { ...money, transactions: [...money.transactions, older] }, loading: false, onRefresh: noop,
  })); });
  const activity = () => rendered.root.findByType(MoneyActivityList);
  assert.equal(activity().props.filteredTransactions.length, 3);
  await act(async () => activity().props.onAllDates());
  assert.equal(activity().props.filteredTransactions.length, 4);
  await act(async () => activity().props.onViewAll());
  assert.match(text(rendered.root.findByProps({ 'aria-label': 'Full Transaction List' })), /2000-01-01/);
});

test('leaving Cash Flow closes its form rather than reopening it on return', async () => {
  await mountHome();
  await act(async () => rendered.root.findByType(AppShell).props.onPrimaryAction());
  await act(async () => workspace().props.onSelectModule('investment'));
  await act(async () => workspace().props.onSelectModule('manager'));
  assert.equal(rendered.root.findByType(AddMoneyModal).props.isOpen, false);
});

test('Cash Flow can expand beyond four categories without losing the total or leaking rankings', async () => {
  const { SpendingPanel } = require('../components/SpendingPanel.tsx');
  const { getSpending } = require('../lib/spending.ts');
  const { localISODate } = require('../lib/dates.ts');
  const date = localISODate();
  const transactions = ['Food', 'Fashion', 'Travel', 'Health', 'Fitness', 'Books'].map((category, index) => ({
    date, type: 'Expense', category, amount: 100 - index * 10, id: String(index),
  }));
  const spending = getSpending(transactions, { month: date.slice(0, 7) });
  let selected;
  const props = { spending,
    onSelect: name => { selected = name; }, periodLabel: 'This month' };
  await act(async () => { rendered = create(h(SpendingPanel, props)); });
  const rows = () => rendered.root.findAllByProps({ className: 'spending-row' });
  assert.equal(rows().length, 4);
  assert.match(text(rows()[0]), /Food.*100\.00.*22\.2%/);
  assert.match(text(rendered.root), /450\.00/);
  await act(async () => rendered.root.findByProps({ 'aria-expanded': false }).props.onClick());
  assert.equal(rows().length, 6);
  await act(async () => rows()[5].props.onClick());
  assert.equal(selected, 'Books');
  await act(async () => rendered.update(h(SpendingPanel, { ...props, hideValues: true })));
  assert.equal(rows().length, 0);
  assert.doesNotMatch(text(rendered.root), /450|Food|Books|%/);
  assert.equal(rendered.root.findAllByType('svg').length, 0);
});

test('category detail includes unpaid purchases and excludes income with the same category', async () => {
  const { localISODate } = require('../lib/dates.ts');
  const date = localISODate();
  const data = { ...money, transactions: [
    { id: 'paid', type: 'Expense', date, amount: 20, category: 'Food' },
    { id: 'card', type: 'Expense', date, amount: 70, category: 'Food', isCardCharge: true },
    { id: 'income', type: 'Income', date, amount: 600, category: 'Food' },
  ] };
  await act(async () => { rendered = create(h(MoneyManager, { data, loading: false, onRefresh: noop })); });
  await act(async () => rendered.root.findByProps({ className: 'spending-row' }).props.onClick());
  const dialog = rendered.root.findByProps({ 'aria-label': 'Food transactions' });
  assert.match(text(dialog), /RM 90\.00/);
  assert.equal(dialog.findAllByProps({ 'aria-label': 'Edit transaction' }).length, 2);
  assert.match(text(dialog), /Unpaid/);
  assert.doesNotMatch(text(dialog), /600\.00/);
});
