(() => {
    "use strict";

    const STORAGE_KEY = "taskflow_tasks_v1";

    const state = {
        tasks: [],
        statusFilter: "all",
        priorityFilter: "all",
        searchQuery: "",
        pendingDeleteId: null
    };

    const elements = {
        statTotal: document.getElementById("statTotal"),
        statPending: document.getElementById("statPending"),
        statCompleted: document.getElementById("statCompleted"),
        statOverdue: document.getElementById("statOverdue"),
        searchInput: document.getElementById("searchInput"),
        filterPills: document.querySelectorAll(".filter-pill"),
        priorityFilter: document.getElementById("priorityFilter"),
        tasksList: document.getElementById("tasksList"),
        emptyState: document.getElementById("emptyState"),
        emptyStateText: document.getElementById("emptyStateText"),
        btnOpenAddModal: document.getElementById("btnOpenAddModal"),
        taskModal: document.getElementById("taskModal"),
        modalTitle: document.getElementById("modalTitle"),
        btnCloseModal: document.getElementById("btnCloseModal"),
        btnCancelModal: document.getElementById("btnCancelModal"),
        taskForm: document.getElementById("taskForm"),
        taskId: document.getElementById("taskId"),
        taskTitle: document.getElementById("taskTitle"),
        taskDescription: document.getElementById("taskDescription"),
        taskStartDate: document.getElementById("taskStartDate"),
        taskDueDate: document.getElementById("taskDueDate"),
        taskTime: document.getElementById("taskTime"),
        taskCategory: document.getElementById("taskCategory"),
        taskPriority: document.getElementById("taskPriority"),
        titleError: document.getElementById("titleError"),
        dueDateError: document.getElementById("dueDateError"),
        confirmModal: document.getElementById("confirmModal"),
        btnCloseConfirm: document.getElementById("btnCloseConfirm"),
        btnCancelDelete: document.getElementById("btnCancelDelete"),
        btnConfirmDelete: document.getElementById("btnConfirmDelete"),
        toast: document.getElementById("toast")
    };

    let toastTimer = null;

    function loadTasks() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) {
                state.tasks = [];
                return;
            }
            const parsed = JSON.parse(raw);
            state.tasks = Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            console.error("Erro ao carregar tarefas do LocalStorage:", error);
            state.tasks = [];
            showToast("Não foi possível carregar os dados salvos.");
        }
    }

    function saveTasks() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state.tasks));
        } catch (error) {
            console.error("Erro ao salvar tarefas no LocalStorage:", error);
            showToast("Erro ao salvar no armazenamento local.");
        }
    }

    function showToast(message) {
        elements.toast.textContent = message;
        elements.toast.hidden = false;
        if (toastTimer) {
            clearTimeout(toastTimer);
        }
        toastTimer = setTimeout(() => {
            elements.toast.hidden = true;
        }, 3000);
    }

    function getDueTimestamp(task) {
        if (!task.dueDate) {
            return Number.MAX_SAFE_INTEGER;
        }
        const timePart = task.time ? task.time : "23:59";
        const parsed = new Date(`${task.dueDate}T${timePart}:00`);
        return Number.isNaN(parsed.getTime()) ? Number.MAX_SAFE_INTEGER : parsed.getTime();
    }

    function isTaskOverdue(task) {
        if (task.completed || !task.dueDate) {
            return false;
        }
        return getDueTimestamp(task) < Date.now();
    }

    function getTaskStatus(task) {
        if (task.completed) {
            return "completed";
        }
        if (isTaskOverdue(task)) {
            return "overdue";
        }
        return "pending";
    }

    function formatDateBR(dateStr) {
        if (!dateStr) {
            return "";
        }
        const parts = dateStr.split("-");
        if (parts.length !== 3) {
            return dateStr;
        }
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    function getPriorityLabel(priority) {
        const labels = {
            alta: "Alta",
            media: "Média",
            baixa: "Baixa"
        };
        return labels[priority] || "Média";
    }

    function getStatusLabel(status) {
        const labels = {
            completed: "Concluída",
            overdue: "Atrasada",
            pending: "Pendente"
        };
        return labels[status] || "Pendente";
    }

    function escapeHtml(text) {
        const div = document.createElement("div");
        div.textContent = text;
        return div.innerHTML;
    }

    function updateStats() {
        const total = state.tasks.length;
        let completed = 0;
        let overdue = 0;
        let pending = 0;

        state.tasks.forEach((task) => {
            const status = getTaskStatus(task);
            if (status === "completed") {
                completed += 1;
            } else if (status === "overdue") {
                overdue += 1;
                pending += 1;
            } else {
                pending += 1;
            }
        });

        elements.statTotal.textContent = String(total);
        elements.statPending.textContent = String(pending);
        elements.statCompleted.textContent = String(completed);
        elements.statOverdue.textContent = String(overdue);
    }

    function getFilteredAndSortedTasks() {
        const query = state.searchQuery.trim().toLowerCase();

        const filtered = state.tasks.filter((task) => {
            const status = getTaskStatus(task);

            if (state.statusFilter === "pending" && task.completed) {
                return false;
            }
            if (state.statusFilter === "completed" && !task.completed) {
                return false;
            }
            if (state.statusFilter === "overdue" && status !== "overdue") {
                return false;
            }

            if (state.priorityFilter !== "all" && task.priority !== state.priorityFilter) {
                return false;
            }

            if (query) {
                const haystack = [
                    task.title || "",
                    task.description || "",
                    task.category || "",
                    formatDateBR(task.dueDate),
                    getStatusLabel(status)
                ]
                    .join(" ")
                    .toLowerCase();

                if (!haystack.includes(query)) {
                    return false;
                }
            }

            return true;
        });

        return filtered.sort((a, b) => {
            if (a.completed !== b.completed) {
                return a.completed ? 1 : -1;
            }
            return getDueTimestamp(a) - getDueTimestamp(b);
        });
    }

    function renderTasks() {
        updateStats();
        const tasks = getFilteredAndSortedTasks();
        elements.tasksList.innerHTML = "";

        if (tasks.length === 0) {
            elements.emptyState.hidden = false;
            if (state.tasks.length === 0) {
                elements.emptyStateText.textContent =
                    "Não há tarefas anteriores. Comece adicionando sua primeira tarefa!";
            } else {
                elements.emptyStateText.textContent =
                    "Nenhuma tarefa encontrada para os filtros ou pesquisa atuais.";
            }
            return;
        }

        elements.emptyState.hidden = true;

        const fragment = document.createDocumentFragment();

        tasks.forEach((task) => {
            const status = getTaskStatus(task);
            const card = document.createElement("article");
            card.className = `task-card${status === "overdue" ? " is-overdue" : ""}${
                task.completed ? " is-completed" : ""
            }`;

            const dueText = task.dueDate
                ? `${formatDateBR(task.dueDate)}${task.time ? ` às ${task.time}` : ""}`
                : "Sem vencimento";

            const descriptionHtml = task.description
                ? `<p class="task-desc">${escapeHtml(task.description)}</p>`
                : "";

            const categoryHtml = task.category
                ? `<span class="badge badge-category"><i class="fa-solid fa-tag" aria-hidden="true"></i>${escapeHtml(
                      task.category
                  )}</span>`
                : "";

            card.innerHTML = `
                <div class="task-main">
                    <button
                        type="button"
                        class="task-check-btn${task.completed ? " checked" : ""}"
                        data-action="toggle"
                        data-id="${task.id}"
                        aria-label="${task.completed ? "Reativar tarefa" : "Concluir tarefa"}"
                        title="${task.completed ? "Reativar tarefa" : "Marcar como concluída"}"
                    >
                        ${task.completed ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : ""}
                    </button>

                    <div class="task-content">
                        <div class="task-title-row">
                            <h3 class="task-title">${escapeHtml(task.title)}</h3>
                            <span class="badge badge-status-${status}">${getStatusLabel(status)}</span>
                        </div>
                        ${descriptionHtml}
                        <div class="task-meta">
                            <span class="badge badge-date${status === "overdue" ? " overdue" : ""}">
                                <i class="fa-regular fa-calendar" aria-hidden="true"></i>
                                ${escapeHtml(dueText)}
                            </span>
                            ${categoryHtml}
                            <span class="badge badge-priority-${task.priority}">
                                Prioridade ${getPriorityLabel(task.priority)}
                            </span>
                        </div>
                    </div>
                </div>

                <div class="task-actions">
                    <button
                        type="button"
                        class="btn-action"
                        data-action="edit"
                        data-id="${task.id}"
                        aria-label="Editar tarefa"
                        title="Editar tarefa"
                    >
                        <i class="fa-regular fa-pen-to-square" aria-hidden="true"></i>
                    </button>
                    <button
                        type="button"
                        class="btn-action btn-delete"
                        data-action="delete"
                        data-id="${task.id}"
                        aria-label="Excluir tarefa"
                        title="Excluir tarefa"
                    >
                        <i class="fa-regular fa-trash-can" aria-hidden="true"></i>
                    </button>
                </div>
            `;

            fragment.appendChild(card);
        });

        elements.tasksList.appendChild(fragment);
    }

    function clearFormErrors() {
        elements.titleError.textContent = "";
        elements.dueDateError.textContent = "";
    }

    function openTaskModal(task = null) {
        clearFormErrors();
        if (task) {
            elements.modalTitle.textContent = "Editar tarefa";
            elements.taskId.value = task.id;
            elements.taskTitle.value = task.title || "";
            elements.taskDescription.value = task.description || "";
            elements.taskStartDate.value = task.startDate || "";
            elements.taskDueDate.value = task.dueDate || "";
            elements.taskTime.value = task.time || "";
            elements.taskCategory.value = task.category || "";
            elements.taskPriority.value = task.priority || "media";
        } else {
            elements.modalTitle.textContent = "Nova tarefa";
            elements.taskForm.reset();
            elements.taskId.value = "";
            elements.taskPriority.value = "media";
        }
        elements.taskModal.hidden = false;
        elements.taskTitle.focus();
    }

    function closeTaskModal() {
        elements.taskModal.hidden = true;
    }

    function openConfirmModal(taskId) {
        state.pendingDeleteId = taskId;
        elements.confirmModal.hidden = false;
    }

    function closeConfirmModal() {
        state.pendingDeleteId = null;
        elements.confirmModal.hidden = true;
    }

    function handleFormSubmit(event) {
        event.preventDefault();
        clearFormErrors();

        const title = elements.taskTitle.value.trim();
        const dueDate = elements.taskDueDate.value;
        let hasError = false;

        if (!title) {
            elements.titleError.textContent = "Informe o título da tarefa.";
            hasError = true;
        }

        if (!dueDate) {
            elements.dueDateError.textContent = "Informe a data de vencimento.";
            hasError = true;
        }

        if (hasError) {
            return;
        }

        const existingId = elements.taskId.value;
        const payload = {
            title,
            description: elements.taskDescription.value.trim(),
            startDate: elements.taskStartDate.value,
            dueDate,
            time: elements.taskTime.value,
            category: elements.taskCategory.value.trim(),
            priority: elements.taskPriority.value || "media"
        };

        if (existingId) {
            const index = state.tasks.findIndex((item) => item.id === existingId);
            if (index !== -1) {
                state.tasks[index] = {
                    ...state.tasks[index],
                    ...payload
                };
                showToast("Tarefa atualizada com sucesso!");
            }
        } else {
            state.tasks.push({
                id: `task_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                ...payload,
                completed: false,
                createdAt: Date.now()
            });
            showToast("Tarefa cadastrada com sucesso!");
        }

        saveTasks();
        closeTaskModal();
        renderTasks();
    }

    function handleTaskAction(event) {
        const button = event.target.closest("button[data-action]");
        if (!button) {
            return;
        }

        const { action, id } = button.dataset;
        const task = state.tasks.find((item) => item.id === id);
        if (!task) {
            return;
        }

        if (action === "toggle") {
            task.completed = !task.completed;
            saveTasks();
            renderTasks();
            showToast(task.completed ? "Tarefa marcada como concluída!" : "Tarefa reativada!");
        } else if (action === "edit") {
            openTaskModal(task);
        } else if (action === "delete") {
            openConfirmModal(id);
        }
    }

    function confirmDeleteTask() {
        if (!state.pendingDeleteId) {
            return;
        }
        state.tasks = state.tasks.filter((item) => item.id !== state.pendingDeleteId);
        saveTasks();
        closeConfirmModal();
        renderTasks();
        showToast("Tarefa excluída com sucesso!");
    }

    function bindEvents() {
        elements.btnOpenAddModal.addEventListener("click", () => openTaskModal());
        elements.btnCloseModal.addEventListener("click", closeTaskModal);
        elements.btnCancelModal.addEventListener("click", closeTaskModal);
        elements.taskForm.addEventListener("submit", handleFormSubmit);

        elements.btnCloseConfirm.addEventListener("click", closeConfirmModal);
        elements.btnCancelDelete.addEventListener("click", closeConfirmModal);
        elements.btnConfirmDelete.addEventListener("click", confirmDeleteTask);

        elements.tasksList.addEventListener("click", handleTaskAction);

        elements.searchInput.addEventListener("input", (event) => {
            state.searchQuery = event.target.value;
            renderTasks();
        });

        elements.filterPills.forEach((pill) => {
            pill.addEventListener("click", () => {
                elements.filterPills.forEach((btn) => btn.classList.remove("active"));
                pill.classList.add("active");
                state.statusFilter = pill.dataset.filter || "all";
                renderTasks();
            });
        });

        elements.priorityFilter.addEventListener("change", (event) => {
            state.priorityFilter = event.target.value;
            renderTasks();
        });

        elements.taskModal.addEventListener("click", (event) => {
            if (event.target === elements.taskModal) {
                closeTaskModal();
            }
        });

        elements.confirmModal.addEventListener("click", (event) => {
            if (event.target === elements.confirmModal) {
                closeConfirmModal();
            }
        });

        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape") {
                if (!elements.taskModal.hidden) {
                    closeTaskModal();
                }
                if (!elements.confirmModal.hidden) {
                    closeConfirmModal();
                }
            }
        });
    }

    function init() {
        loadTasks();
        bindEvents();
        renderTasks();
    }

    init();
})();
