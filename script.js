
const statuses = ['not-started','completed','running','cancelled'];
const KEY = 'task-board-timed-v1';
let tasks = [], editingId = null;

try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '[]');
    tasks = Array.isArray(saved) ? saved : [];
} catch { tasks = []; }

const $ = id => document.getElementById(id);
const dialog = $('taskDialog'), form = $('taskForm');
const nameInput = $('taskName'), descInput = $('taskDescription');
const startInput = $('startTime'), deadlineInput = $('deadline');

const save = () => localStorage.setItem(KEY, JSON.stringify(tasks));
const escapeHTML = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

const dateText = d => new Date(d).toLocaleString([], {
    day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'
});

const localDate = d => {
    d = new Date(d);
    return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);
};

const duration = ms => {
    let m = Math.max(0,Math.floor(ms/60000)),d = Math.floor(m/1440);
    let h = Math.floor(m%1440/60),min = m%60;
    return d ? `${d}d ${h}h` : h ? `${h}h ${min}m` : `${min}m`;
};

const overdue = t => t.status === 'running' && Date.now() > new Date(t.deadlineAt).getTime();

function updateStatuses() {
    let changed = false, now = Date.now();
    tasks.forEach(t => {
        if (['completed','cancelled'].includes(t.status)) return;
        let status = new Date(t.startAt).getTime() <= now ? 'running' : 'not-started';
        if (status !== t.status) {
            t.status = status;
            if (status === 'running') t.startedAt = t.startAt;
            changed = true;
        }
    });
    if (changed) save();
}

function updateTracking() {
    $('totalCount').textContent = tasks.length;
    $('runningCount').textContent = tasks.filter(t => t.status === 'running').length;
    $('completedCount').textContent = tasks.filter(t => t.status === 'completed').length;
    $('overdueCount').textContent = tasks.filter(overdue).length;
}

function render() {
    updateStatuses();

    statuses.forEach(status => {
        const list = $(status), items = tasks.filter(t => t.status === status);
        list.innerHTML = items.length ? '' : '<div class="empty">No tasks here</div>';
        list.parentElement.querySelector('.count').textContent = items.length;

        items.forEach(t => {
            const now = Date.now(), start = new Date(t.startAt).getTime();
            const end = new Date(t.deadlineAt).getTime();
            const total = Math.max(1,end-start);
            const progress = Math.min(100,Math.round(Math.max(0,Math.min(now-start,total))/total*100));
            const late = overdue(t);

            let tracking = status === 'not-started'
                ? `Starts: ${dateText(t.startAt)}`
                : status === 'running'
                ? late ? `Overdue by ${duration(now-end)}` : `Time left: ${duration(end-now)}`
                : status === 'completed'
                ? `Time taken: ${duration(new Date(t.completedAt || now)-new Date(t.startedAt || t.startAt))}`
                : 'Task cancelled';

            const card = document.createElement('article');
            card.className = 'task';
            card.innerHTML = `
                <div class="task-title">${escapeHTML(t.title)}</div>
                ${t.description ? `<div class="task-description">${escapeHTML(t.description)}</div>` : ''}
                <div class="task-meta">
                    <span>Deadline: ${dateText(t.deadlineAt)}</span>
                    <span class="${late ? 'overdue' : ''}">${tracking}</span>
                </div>
                ${['running','completed'].includes(status) ? `<div class="task-progress"><span style="width:${status === 'completed' ? 100 : progress}%"></span></div>` : ''}
                <div class="task-actions">
                    <button data-action="edit">Edit</button>
                    ${['running','not-started'].includes(status) ? '<button data-action="complete">Complete</button><button data-action="cancel">Cancel</button>' : ''}
                    ${status === 'cancelled' ? '<button data-action="reopen">Reopen</button>' : ''}
                    <button data-action="delete">Delete</button>
                </div>`;

            card.addEventListener('click', e => {
                const action = e.target.dataset.action;
                if (!action) return;

                if (action === 'edit') openEdit(t.id);
                if (action === 'complete') {
                    t.status = 'completed';
                    t.completedAt = new Date().toISOString();
                    t.startedAt ||= t.startAt;
                }
                if (action === 'cancel') {
                    t.status = 'cancelled';
                    t.cancelledAt = new Date().toISOString();
                }
                if (action === 'reopen') {
                    t.status = start <= Date.now() ? 'running' : 'not-started';
                    delete t.cancelledAt;
                    if (t.status === 'running') t.startedAt = t.startAt;
                }
                if (action === 'delete') {
                    if (!confirm('Delete this task permanently?')) return;
                    tasks = tasks.filter(x => x.id !== t.id);
                }

                save();
                render();
            });
            list.appendChild(card);
        });
    });
    updateTracking();
}

function openAdd() {
    editingId = null;
    form.reset();
    $('modalTitle').textContent = 'Add a new task';
    $('saveTask').textContent = 'Save task';
    const now = new Date();
    startInput.value = localDate(now);
    deadlineInput.value = localDate(now.getTime()+3600000);
    dialog.showModal();
    nameInput.focus();
}

function openEdit(id) {
    const t = tasks.find(x => x.id === id);
    if (!t) return;
    editingId = id;
    nameInput.value = t.title;
    descInput.value = t.description || '';
    startInput.value = localDate(t.startAt);
    deadlineInput.value = localDate(t.deadlineAt);
    $('modalTitle').textContent = 'Edit task';
    $('saveTask').textContent = 'Update task';
    dialog.showModal();
    nameInput.focus();
}

$('addTask').addEventListener('click',openAdd);
$('closeDialog').addEventListener('click',() => dialog.close());
$('cancelDialog').addEventListener('click',() => dialog.close());

form.addEventListener('submit',e => {
    e.preventDefault();

    const title = nameInput.value.trim();
    const description = descInput.value.trim();
    const start = new Date(startInput.value).getTime();
    const end = new Date(deadlineInput.value).getTime();

    if (!title) return alert('Please enter a task name.');
    if (!startInput.value || !deadlineInput.value || isNaN(start) || isNaN(end))
        return alert('Please select both start time and deadline.');
    if (end <= start) return alert('Deadline must be later than the start time.');

    const details = {
        title,description,
        startAt:new Date(start).toISOString(),
        deadlineAt:new Date(end).toISOString()
    };

    if (editingId) {
        const t = tasks.find(x => x.id === editingId);
        if (t) {
            Object.assign(t,details);
            if (!['completed','cancelled'].includes(t.status)) {
                t.status = start <= Date.now() ? 'running' : 'not-started';
                t.startedAt = t.status === 'running' ? details.startAt : null;
            }
        }
    } else {
        tasks.unshift({
            id:crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
            ...details,
            status:start <= Date.now() ? 'running' : 'not-started',
            createdAt:new Date().toISOString(),
            startedAt:start <= Date.now() ? details.startAt : null
        });
    }

    save();
    render();
    dialog.close();
});

function refreshClock() {
    $('liveClock').textContent = new Date().toLocaleString([], {
        weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'
    });
}

function refresh() {
    refreshClock();
    render();
}

refresh();
setInterval(refresh,15000);
document.addEventListener('visibilitychange',() => {
    if (!document.hidden) refresh();
});
