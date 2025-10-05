let usuario = localStorage.getItem('usuario') || "";
let itens = [];
let listasHistorico = [];

// DOM helper
const byId = (id) => document.getElementById(id);

// --- Inicializa tela ---
window.addEventListener('DOMContentLoaded', () => {
    if (usuario) {
        byId('usuario-nome').innerText = usuario;
        mostrarTela('tela-inicial');
        carregarListasHistorico();
    } else {
        mostrarTela('login');
    }
});

// --- Controle de telas ---
function mostrarTela(tela) {
    document.querySelectorAll('div[id]').forEach(d => d.classList.add('hidden'));
    const el = byId(tela);
    if (el) el.classList.remove('hidden');
}

// --- Login / Registro ---
function mostrarLogin() { mostrarTela('login'); }
function mostrarRegistro() { mostrarTela('registro'); }

async function fazerLogin() {
    const nome = byId('login-nome').value.trim();
    const senha = byId('login-senha').value.trim();
    if (!nome || !senha) return alert("Preencha nome e senha.");

    try {
        const res = await fetch('/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome, senha })
        });
        const d = await res.json();
        if (d.ok) {
            usuario = d.usuario;
            localStorage.setItem('usuario', usuario);
            byId('usuario-nome').innerText = usuario;
            mostrarTela('tela-inicial');
            carregarListasHistorico();
        } else {
            alert(d.msg || "Erro no login");
        }
    } catch (err) {
        alert("Erro de conexão.");
        console.error(err);
    }
}

async function fazerRegistro() {
    const nome = byId('registro-nome').value.trim();
    const senha = byId('registro-senha').value.trim();
    if (!nome || !senha) return alert("Preencha nome e senha.");

    try {
        const res = await fetch('/usuarios', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome, senha })
        });
        const d = await res.json();
        if (d.ok) {
            alert("Usuário cadastrado! Faça login.");
            mostrarLogin();
        } else {
            alert(d.msg || "Erro ao cadastrar.");
        }
    } catch (err) {
        alert("Erro de conexão.");
        console.error(err);
    }
}

// --- Logout ---
function logout() {
    usuario = "";
    localStorage.removeItem('usuario');
    mostrarTela('login');
}

// --- Nova Lista: adicionar item ---
function adicionarItem() {
    if (!usuario) return alert("Faça login primeiro!");
    const nome = byId('item-nome').value.trim();
    const qtd = parseFloat(byId('item-quantidade').value);
    let preco = parseFloat(byId('item-preco').value);

    // Sugere preço com base em histórico
    if (isNaN(preco) || byId('item-preco').value.trim() === '') {
        const historicoPreco = obterPrecoHistorico(nome);
        if (historicoPreco) preco = historicoPreco;
        else preco = 0;
    }

    if (!nome || qtd < 1) {
        return alert("Preencha todos os campos corretamente!");
    }

    const exists = itens.findIndex(it => it.nome.toLowerCase() === nome.toLowerCase());
    const itemObj = { nome, quantidade: qtd, preco_unitario: Number(preco) };
    if (exists >= 0) itens[exists] = itemObj;
    else itens.push(itemObj);

    atualizarTabela();
    byId('item-nome').value = "";
    byId('item-quantidade').value = 1;
    byId('item-preco').value = "";
}

// --- Sugere preço médio do item histórico ---
function obterPrecoHistorico(nomeItem) {
    const precos = [];
    listasHistorico.forEach(l => {
        l.itens.forEach(i => {
            if (i.nome.toLowerCase() === nomeItem.toLowerCase() && i.preco_unitario > 0) {
                precos.push(i.preco_unitario);
            }
        });
    });
    if (precos.length === 0) return null;
    const soma = precos.reduce((a,b)=>a+b,0);
    return (soma / precos.length).toFixed(2);
}

// --- Atualiza tabela ---
function atualizarTabela() {
    const tabela = byId('tabela-itens');
    tabela.innerHTML = '<tr><th>Item</th><th>Qtd</th><th>Preço Unit.</th><th>Subtotal</th><th>Ações</th></tr>';
    let total = 0;
    itens.forEach((i, idx) => {
        const subtotal = i.quantidade * i.preco_unitario;
        total += subtotal;
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${escapeHtml(i.nome)}</td>
                        <td>${i.quantidade}</td>
                        <td>R$ ${i.preco_unitario.toFixed(2)}</td>
                        <td>R$ ${subtotal.toFixed(2)}</td>
                        <td><button onclick="removerItem(${idx})">❌</button></td>`;
        tabela.appendChild(tr);
    });
    byId('total').innerText = total.toFixed(2);
}

function escapeHtml(s) {
    return String(s).replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function removerItem(idx) {
    itens.splice(idx, 1);
    atualizarTabela();
}

// --- Finalizar lista ---
async function finalizarLista() {
    if (!usuario) return alert("Faça login primeiro!");
    const nome_lista = byId('nome-lista').value.trim();
    if (!nome_lista || itens.length === 0) return alert("Preencha o nome da lista e adicione itens!");

    try {
        const res = await fetch('/listas', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ nome: nome_lista, itens, usuario })
        });
        const d = await res.json();
        if (d.ok) {
            alert("Lista salva!");
            itens = [];
            byId('nome-lista').value = "";
            atualizarTabela();
            mostrarTela('tela-inicial');
            carregarListasHistorico();
        } else {
            alert("Erro ao salvar: " + (d.msg || ''));
        }
    } catch (err) {
        alert("Erro de conexão ao salvar lista.");
        console.error(err);
    }
}

// --- Listas anteriores ---
async function carregarListasHistorico() {
    if (!usuario) return;
    try {
        const res = await fetch(`/listas?usuario=${encodeURIComponent(usuario)}`);
        const data = await res.json();
        listasHistorico = data || [];
        const tabela = byId('tabela-listas');
        tabela.innerHTML = '<tr><th>Nome</th><th>Data</th><th>Total</th><th>Ações</th></tr>';
        listasHistorico.forEach(l => {
            const tr = document.createElement('tr');
            tr.innerHTML = `<td>${escapeHtml(l.nome)}</td>
                            <td>${l.data}</td>
                            <td>R$ ${Number(l.total).toFixed(2)}</td>
                            <td>
                                <button onclick="mostrarDetalhes(${l.id})">Ver Itens</button>
                                <button onclick="excluirLista(${l.id})">❌</button>
                            </td>`;
            tabela.appendChild(tr);
        });
    } catch (err) {
        console.error(err);
    }
}

// --- Mostrar detalhes ---
function mostrarDetalhes(id) {
    const lista = listasHistorico.find(l => l.id === id);
    if (!lista) return alert("Lista não encontrada.");
    const tabela = byId('tabela-itens-detalhes');
    tabela.innerHTML = '<tr><th>Item</th><th>Qtd</th><th>Preço Unit.</th><th>Subtotal</th></tr>';
    lista.itens.forEach(i => {
        const subtotal = i.quantidade * i.preco_unitario;
        const tr = document.createElement('tr');
        tr.innerHTML = `<td>${escapeHtml(i.nome)}</td>
                        <td>${i.quantidade}</td>
                        <td>R$ ${Number(i.preco_unitario).toFixed(2)}</td>
                        <td>R$ ${subtotal.toFixed(2)}</td>`;
        tabela.appendChild(tr);
    });
    mostrarTela('listas-anteriores');
}

// --- Excluir lista ---
async function excluirLista(id) {
    if (!usuario) return;
    if (!confirm("Deseja realmente excluir esta lista?")) return;

    try {
        const res = await fetch('/excluir_lista', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id, usuario })
        });
        const d = await res.json();
        if (d.ok) {
            alert("Lista excluída!");
            carregarListasHistorico();
        } else {
            alert(d.msg || "Erro ao excluir lista.");
        }
    } catch (err) {
        alert("Erro de conexão ao excluir lista.");
        console.error(err);
    }
}
