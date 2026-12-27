// Taskly stores the task list in this browser, so no account or server is needed.
const STORAGE_KEY = 'taskly-tasks-v1';
const taskForm = document.querySelector('#taskForm');
const taskTitleInput = document.querySelector('#taskTitle');
const priorityInput = document.querySelector('#priority');
const dueDateInput = document.querySelector('#dueDate');
const taskList = document.querySelector('#taskList');
const searchInput = document.querySelector('#searchInput');
const editDialog = document.querySelector('#editDialog');
const editForm = document.querySelector('#editForm');

let tasks = loadTasks();
let currentFilter = 'all';
let editingTaskId = null;

document.querySelector('#today').textContent = new Intl.DateTimeFormat(undefined, {
  weekday: 'long', month: 'long', day: 'numeric'
}).format(new Date());

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(saved) ? saved.filter(task => task && typeof task.id === 'string' && typeof task.title === 'string') : [];
  } catch {
    return [];
  }
}

function saveTasks() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatDate(dateString) {
  if (!dateString) return '';
  const date = new Date(`${dateString}T00:00:00`);
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
}

function isOverdue(task) {
  if (!task.dueDate || task.completed) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return new Date(`${task.dueDate}T00:00:00`) < today;
}

function render() {
  const completeCount = tasks.filter(task => task.completed).length;
  const pendingCount = tasks.length - completeCount;
  const percent = tasks.length ? Math.round((completeCount / tasks.length) * 100) : 0;
  document.querySelector('#totalCount').textContent = tasks.length;
  document.querySelector('#pendingCount').textContent = pendingCount;
  document.querySelector('#completedCount').textContent = completeCount;
  document.querySelector('#allTabCount').textContent = tasks.length;
  document.querySelector('#progressNumber').textContent = `${percent}%`;
  document.querySelector('#listSummary').textContent = tasks.length
    ? `${pendingCount} ${pendingCount === 1 ? 'task' : 'tasks'} left to do`
    : 'A clear list makes a clear mind.';

  const query = searchInput.value.trim().toLowerCase();
  const visibleTasks = tasks.filter(task => {
    const matchesFilter = currentFilter === 'all' || (currentFilter === 'completed' ? task.completed : !task.completed);
    return matchesFilter && task.title.toLowerCase().includes(query);
  });
  taskList.replaceChildren();

  if (!visibleTasks.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const icon = document.createElement('div');
    icon.className = 'empty-icon';
    icon.textContent = query ? '⌕' : (tasks.length ? '✦' : '✓');
    const title = document.createElement('strong');
    title.textContent = query ? 'No matching tasks' : (tasks.length ? 'Nothing to see here' : 'Your list is clear');
    const message = document.createElement('p');
    message.textContent = query ? 'Try another search.' : (tasks.length ? 'Try another filter to find your tasks.' : 'Add a task above and get started.');
    empty.append(icon, title, message);
    taskList.append(empty);
    return;
  }

  visibleTasks.forEach(task => taskList.append(createTaskRow(task)));
}

function createTaskRow(task) {
  const row = document.createElement('article');
  row.className = `task-row${task.completed ? ' completed' : ''}`;

  const checkbox = document.createElement('button');
  checkbox.type = 'button';
  checkbox.className = 'check-button';
  checkbox.setAttribute('aria-label', task.completed ? 'Mark as pending' : 'Mark as completed');
  checkbox.textContent = task.completed ? '✓' : '';
  checkbox.addEventListener('click', () => toggleTask(task.id));

  const content = document.createElement('div');
  content.className = 'task-content';
  const title = document.createElement('div');
  title.className = 'task-title';
  title.textContent = task.title;
  const meta = document.createElement('div');
  meta.className = 'task-meta';
  const priority = document.createElement('span');
  const safePriority = ['high', 'medium', 'low'].includes(task.priority) ? task.priority : 'medium';
  priority.className = `priority ${safePriority}`;
  priority.textContent = `${safePriority} priority`;
  const created = document.createElement('span');
  created.textContent = `Added ${formatDate(task.createdAt.slice(0, 10))}`;
  meta.append(priority, created);
  if (task.dueDate) {
    const due = document.createElement('span');
    due.className = `due-date${isOverdue(task) ? ' overdue' : ''}`;
    due.textContent = `Due ${formatDate(task.dueDate)}${isOverdue(task) ? ' · overdue' : ''}`;
    meta.append(due);
  }
  content.append(title, meta);

  const actions = document.createElement('div');
  actions.className = 'row-actions';
  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.className = 'icon-button';
  editButton.setAttribute('aria-label', `Edit ${task.title}`);
  editButton.title = 'Edit task';
  editButton.textContent = '✎';
  editButton.addEventListener('click', () => openEdit(task));
  const deleteButton = document.createElement('button');
  deleteButton.type = 'button';
  deleteButton.className = 'icon-button delete';
  deleteButton.setAttribute('aria-label', `Delete ${task.title}`);
  deleteButton.title = 'Delete task';
  deleteButton.textContent = '×';
  deleteButton.addEventListener('click', () => deleteTask(task.id));
  actions.append(editButton, deleteButton);
  row.append(checkbox, content, actions);
  return row;
}

taskForm.addEventListener('submit', event => {
  event.preventDefault();
  const title = taskTitleInput.value.trim();
  if (!title) return;
  tasks.unshift({
    id: makeId(), title, priority: priorityInput.value,
    dueDate: dueDateInput.value, createdAt: new Date().toISOString(), completed: false
  });
  saveTasks();
  taskForm.reset();
  priorityInput.value = 'medium';
  currentFilter = 'all';
  updateFilterButtons();
  render();
  taskTitleInput.focus();
});

function toggleTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task) return;
  task.completed = !task.completed;
  saveTasks();
  render();
}

function deleteTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task || !window.confirm(`Delete “${task.title}”?`)) return;
  tasks = tasks.filter(item => item.id !== id);
  saveTasks();
  render();
}

function openEdit(task) {
  editingTaskId = task.id;
  document.querySelector('#editTitle').value = task.title;
  document.querySelector('#editPriority').value = task.priority || 'medium';
  document.querySelector('#editDueDate').value = task.dueDate || '';
  editDialog.showModal();
  document.querySelector('#editTitle').focus();
}

editForm.addEventListener('submit', event => {
  event.preventDefault();
  const task = tasks.find(item => item.id === editingTaskId);
  const title = document.querySelector('#editTitle').value.trim();
  if (!task || !title) return;
  task.title = title;
  task.priority = document.querySelector('#editPriority').value;
  task.dueDate = document.querySelector('#editDueDate').value;
  saveTasks();
  editDialog.close();
  render();
});

function updateFilterButtons() {
  document.querySelectorAll('.filter-button').forEach(button => {
    const active = button.dataset.filter === currentFilter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

document.querySelectorAll('.filter-button').forEach(button => {
  button.addEventListener('click', () => {
    currentFilter = button.dataset.filter;
    updateFilterButtons();
    render();
  });
});

searchInput.addEventListener('input', render);
document.querySelector('#clearCompleted').addEventListener('click', () => {
  const completed = tasks.filter(task => task.completed);
  if (!completed.length) return;
  if (!window.confirm(`Clear ${completed.length} completed ${completed.length === 1 ? 'task' : 'tasks'}?`)) return;
  tasks = tasks.filter(task => !task.completed);
  saveTasks();
  render();
});
document.querySelector('#closeDialog').addEventListener('click', () => editDialog.close());
document.querySelector('#cancelEdit').addEventListener('click', () => editDialog.close());

updateFilterButtons();
render();
