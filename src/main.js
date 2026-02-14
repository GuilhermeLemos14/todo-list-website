// constantes e variáveis
const titleInput = document.querySelector("#title-name");
const todoList = document.querySelector("#todo-list");
const fileImport = document.querySelector("#file-import");

const clearBtn = document.querySelector("#clear-btn");
const statusBtn = document.querySelector("#status-btn");

var tasks = [];
var taskObservers = [];

// constantes atualizáveis (com retorno convertido para array)
const needOptionBtns = () =>
	Array.from(document.querySelectorAll(".need-option"));
const todoListChildren = () => Array.from(todoList?.children || []);

// funções menores
// retorno do index da opção
const indexTodoList = (value) =>
	tasks.findIndex((task) => task.value === (value ?? todoList.value));

// gerar os valores para as opções
const generateValue = (name) =>
	name
		.normalize("NFD") // separa as acentuações dos caracteres
		.replace(/\W/g, "") // remove todos os símbolos não alfanuméricos
		.toLowerCase(); // converte para minúsculas

const clearElementValue = (...elements) =>
	elements.forEach((element) => (element.value = ""));

// executar efeitos sonoros
function play(sound) {
	const playSound = document.querySelector(`#sfx-${sound}`);
	playSound.currentTime = 0;
	playSound.play();
}

// observers
const saveTaskSettings = () => {
	localStorage.setItem("tasks", JSON.stringify(tasks));
};

function analyzeList() {
	clearBtn.disabled = tasks.length === 0;
}

function updateUI() {
	todoList.innerHTML = "";
	clearElementValue(todoList);
	tasks.forEach((task) => {
		const newOpt = document.createElement("div");
		newOpt.ariaSelected = "false";
		newOpt.textContent = task.name;
		newOpt.value = task.value;
		if (task.status) newOpt.setAttribute("completed", "");
		todoList.appendChild(newOpt);
	});
}

/* funções maiores */
function getCookie(name) {
	const cookieArr = document.cookie.split("; ");
	for (let i = 0; i < cookieArr.length; i++) {
		let cookiePair = cookieArr[i].split("=");
		if (name === cookiePair[0]) {
			return cookiePair[1];
		}
	}
}

function onPageLoad() {
	// executado ao recarregar a página
	clearElementValue(titleInput, fileImport);

	const savedTasks = localStorage.getItem("tasks");
	if (savedTasks) {
		tasks = JSON.parse(savedTasks);
		tasks.forEach((task) => executeStrategy("create", task));
	}

	if (getCookie("export") === "true") {
		play("save");
		document.cookie = "export=;path=/";
	}
}

function onBlurTodoList(force = false) {
	const isSomeBtnActive = needOptionBtns().some(
		(button) => document.activeElement !== button
	);

	if (force || isSomeBtnActive) {
		todoListChildren().forEach((option) => {
			option.ariaSelected = "false";
		});

		needOptionBtns().forEach((button) => {
			button.disabled = true;
		});
	}
}

function onChangeOption(event) {
	// habilitando os botões
	needOptionBtns().forEach((button) => {
		button.disabled = false;
	});

	// acessibilidade
	todoListChildren().forEach((option) => {
		option.ariaSelected = "false";
	});

	const selectedTask = event.target;
	if (selectedTask) {
		const optStatus = selectedTask.hasAttribute("completed");

		selectedTask.ariaSelected = "true";
		statusBtn.value = `${optStatus ? "Desconcluir" : "Concluir"} tarefa`;
		statusBtn.title = `Selecione uma tarefa para ${optStatus ? "des" : ""}concluí-la`;

		todoList.value = selectedTask.value;
	}
}

// strategy
const TaskStrategies = {
	create: (config) => {
		const inputTaskTitle = titleInput.value.trim();
		const taskTitle = config ? config.name : inputTaskTitle;
		const taskValue = generateValue(taskTitle);

		// verificações
		if (!config && inputTaskTitle === "") {
			window.alert("Nome da tarefa inválido! Tente novamente.");
			return;
		}

		if (tasks.some((task) => task.value === inputTaskTitle)) {
			window.alert("Essa tarefa já existe! Tente novamente.");
			return;
		}

		clearElementValue(titleInput);

		if (!config) {
			// configuração para o json
			tasks.push({
				name: taskTitle,
				value: taskValue,
				status: false,
			});
			play("save");
		}
	},

	complete: () => {
		const index = indexTodoList();
		if (index === -1) {
			window.alert("Nenhuma tarefa foi selecionada!");
			return;
		}

		if (!todoListChildren()[index]) {
			console.error("Elemento correspondente no DOM não encontrado.");
			return;
		}

		tasks[index].status = !tasks[index].status;
		play("save");
	},

	remove: () => {
		const index = indexTodoList();
		if (index === -1) {
			window.alert("Nenhuma tarefa foi selecionada!");
			return;
		}

		// remoção
		tasks.splice(index, 1);
		todoListChildren()[index].remove();

		play("delete");
		onBlurTodoList();
	},

	clear: () => {
		if (tasks.length === 0) {
			window.alert("A sua lista não tem tarefas a serem excluídas.");
			return;
		}

		const willClearList = window.confirm(
			"Atenção! Ao limpar a lista, você perderá-la permanentemente. Deseja continuar?"
		);
		if (!willClearList) return;

		tasks = Array();
		statusBtn.value = "Concluir tarefa";
		play("delete");
	},

	import: () => {
		const file = fileImport.files[0];

		// verificação da importação
		if (!file) {
			clearElementValue(fileImport);
			return;
		}

		// verificação do tipo de arquivo
		if (file.type !== "application/json") {
			window.alert("Por favor, selecione um arquivo JSON válido.");
			return;
		}

		// lendo o arquivo
		const reader = new FileReader();
		reader.onload = function (event) {
			// criando as tarefas
			try {
				tasks = JSON.parse(event.target.result);
				for (let task of tasks) {
					executeStrategy("create", task);
				}
			} catch (error) {
				window.alert(
					"Ocorreu um erro durante a importação da lista de tarefas!"
				);
				console.error("Erro ao processar arquivo JSON:", error);
			}
		};

		// executando a leitura do arquivo
		reader.readAsText(file);
		play("save");

		clearElementValue(fileImport);
	},

	export: () => {
		saveTaskSettings(); // previnindo erros

		const fileExport = document.querySelector("#file-export");
		fileExport.click();

		// processo de exportação e preparação para o download
		const jsonString = JSON.stringify(tasks, null, 4);
		const blob = new Blob([jsonString], { type: "application/json" });

		// aderindo tudo para o download (o som é adicionado pelo cookie)
		fileExport.href = URL.createObjectURL(blob);
		fileExport.download = "todo-list.json";
		document.cookie = "export=true;path=/";

		fileExport.click();
		URL.revokeObjectURL(fileExport.href);
	},
};

function executeStrategy(action, ...args) {
	if (TaskStrategies[action]) {
		TaskStrategies[action](...args);
		notifyObservers();
	}
}

// observer
function addObservers(...observers) {
	observers.forEach((observer) => taskObservers.push(observer));
}

function notifyObservers() {
	taskObservers.forEach((observer) => observer());
}

// adicionando observers
addObservers(saveTaskSettings, analyzeList, updateUI);

/* eventos */
// botões e manipulação de tarefas
document.querySelector("#create-btn").addEventListener("click", () => {
	executeStrategy("create");
});

clearBtn.addEventListener("click", () => {
	executeStrategy("clear");
});

document.querySelector("#remove-btn").addEventListener("mousedown", () => {
	executeStrategy("remove");
});

statusBtn.addEventListener("mousedown", () => {
	executeStrategy("complete");
});

// importações e exportações
fileImport.addEventListener("change", () => {
	executeStrategy("import");
});

document.querySelector("#export-btn").addEventListener("click", () => {
	executeStrategy("export");
});

document.querySelector("#import-btn").addEventListener("click", () => {
	fileImport.click();
});

// outros eventos
document.addEventListener("DOMContentLoaded", onPageLoad);

// ao clicar em enter, cria a tarefa
titleInput.addEventListener("keydown", (event) => {
	if (event.key === "Enter") {
		executeStrategy("create");
	}
});

// comportamento em botões com change e select
var isBlur = true;
const onSelectWithChange = (event) => {
	if (event.target === todoList) return;
	play("select");
	onChangeOption(event);
	isBlur = false;
};

const blurWithTimeout = () => {
	setTimeout(() => {
		onBlurTodoList();
	}, 1);
};

todoList.addEventListener("change", (event) => {
	if (!isBlur) {
		onSelectWithChange(event);
	}
});

todoList.addEventListener("click", onSelectWithChange);
todoList.addEventListener("blur", () => {
	blurWithTimeout();
	isBlur = true;
});

needOptionBtns().forEach((button) => {
	button.addEventListener("mouseup", blurWithTimeout);
});

onBlurTodoList(true);
