import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getFirestore, doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";

const firebaseConfig = {
  apiKey: "AIzaSyDBXVR2RESuvVbx7gQ9PrlJluycJWzGdNw",
  authDomain: "sistema-precos-1b770.firebaseapp.com",
  projectId: "sistema-precos-1b770",
  storageBucket: "sistema-precos-1b770.firebasestorage.app",
  messagingSenderId: "833660695608",
  appId: "1:833660695608:web:e67eecd3a7dfdf4daae2cd"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

document.addEventListener('DOMContentLoaded', async () => {
    const loginScreen = document.getElementById('login-screen');
    const appContainer = document.getElementById('app-container');
    const loginEmailInput = document.getElementById('login-email');
    const loginPasswordInput = document.getElementById('login-password');
    const btnLoginAdmin = document.getElementById('btn-login-admin');
    const loginError = document.getElementById('login-error');
    const userInfoText = document.getElementById('user-info');
    const btnLogoutAdmin = document.getElementById('btn-logout-admin');

    const btnToggleAdmin = document.getElementById('btn-toggle-admin');
    const adminArea = document.getElementById('admin-area');
    const btnUpload = document.getElementById('btn-upload');
    const btnDownloadBase = document.getElementById('btn-download-base');
    const fileInput = document.getElementById('excel-file');
    const statusMsg = document.getElementById('upload-status');
    const errorLog = document.getElementById('error-log');
    const lastUpdateText = document.getElementById('last-update');

    const searchInput = document.getElementById('search-input');
    const btnSearch = document.getElementById('btn-search');
    const btnClear = document.getElementById('btn-clear');
    const resultsList = document.getElementById('results-list');

    let baseDeDados = [];
    let carrinho = JSON.parse(localStorage.getItem('carrinhoCotacao') || '[]');
    if (carrinho.length > 0 && carrinho[0].valorTotalLinha === undefined) {
        carrinho = [];
        localStorage.removeItem('carrinhoCotacao');
    }

    const cartList = document.getElementById('cart-list');
    const cartCount = document.getElementById('cart-count');
    const cartTotal = document.getElementById('cart-total');
    const cartTotalIpi = document.getElementById('cart-total-ipi');
    const logoMinhaFile = document.getElementById('logo-minha-file');
    const logoRepresentadaFile = document.getElementById('logo-representada-file');
    const btnCopyCart = document.getElementById('btn-copy-cart');
    const btnClearCart = document.getElementById('btn-clear-cart');
    const btnExportCsv = document.getElementById('btn-export-csv');
    const btnExportPdf = document.getElementById('btn-export-pdf');

    const modal = document.getElementById('add-modal');
    const btnModalCancel = document.getElementById('modal-cancel');
    const btnModalConfirm = document.getElementById('modal-confirm');
    const inputQty = document.getElementById('modal-qty');
    const inputDiscount = document.getElementById('modal-discount');
    const inputTax = document.getElementById('modal-tax');
    let itemPendente = null;

    function formatarMoeda(valor) {
        return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    }

    function formatarEmbalagemLimpa(emb) {
        return String(emb || '')
            .replace(/^[\s\-()]+|[\s\-()]+$/g, '')
            .replace(/\bLT\b/gi, ' l')
            .replace(/\s+/g, ' ')
            .trim();
    }

    function formatarTituloItem(item) {
        const embLimpa = formatarEmbalagemLimpa(item.embalagem);
        return embLimpa
            ? `${item.codigo} - ${item.nome} - ${embLimpa}`
            : `${item.codigo} - ${item.nome}`;
    }

    function obterValoresItem(item) {
        const qtd = item.quantidade || 1;
        const unitLiq = item.valorUnitarioFinal || 0;
        const impPerc = parseFloat(item.impostoAplicado) || 0;
        const unitComImposto = unitLiq * (1 + (impPerc / 100));
        const totalLiquidoLinha = item.valorTotalLinha !== undefined ? item.valorTotalLinha : (unitLiq * qtd);
        const totalComImpostoLinha = unitComImposto * qtd;

        return {
            qtd,
            impPerc,
            unitLiq,
            unitComImposto,
            totalLiquidoLinha,
            totalComImpostoLinha
        };
    }

    function calcularTotaisCotacao() {
        let totalLiquido = 0;
        let totalComImposto = 0;

        carrinho.forEach(item => {
            const calc = obterValoresItem(item);
            totalLiquido += calc.totalLiquidoLinha;
            totalComImposto += calc.totalComImpostoLinha;
        });

        if (cartTotal) cartTotal.innerText = formatarMoeda(totalLiquido);
        if (cartTotalIpi) cartTotalIpi.innerText = formatarMoeda(totalComImposto);

        return { totalLiquido, totalComImposto };
    }

    // Monitorizar estado de login
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            loginScreen.classList.add('hidden');
            appContainer.classList.remove('hidden');
            userInfoText.innerText = `Logado: ${user.email}`;

            if (user.email === 'calibrerep@gmail.com') {
                if (btnToggleAdmin) btnToggleAdmin.style.display = 'inline-block';
            } else {
                if (btnToggleAdmin) btnToggleAdmin.style.display = 'none';
                if (adminArea) adminArea.classList.add('hidden');
            }

            await carregarDadosDaNuvem();
        } else {
            loginScreen.classList.remove('hidden');
            appContainer.classList.add('hidden');
            userInfoText.innerText = '';
        }
    });

    if (btnLoginAdmin) {
        btnLoginAdmin.addEventListener('click', realizarLogin);
        loginPasswordInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') realizarLogin(); });
    }

    async function realizarLogin() {
        const email = loginEmailInput.value.trim();
        const senha = loginPasswordInput.value.trim();
        loginError.innerText = '';

        if (!email || !senha) {
            loginError.innerText = 'Preencha o e-mail e a senha.';
            return;
        }

        try {
            await signInWithEmailAndPassword(auth, email, senha);
            loginEmailInput.value = '';
            loginPasswordInput.value = '';
        } catch (error) {
            loginError.innerText = 'Erro: E-mail ou senha incorretos.';
        }
    }

    if (btnLogoutAdmin) {
        btnLogoutAdmin.addEventListener('click', async () => {
            await signOut(auth);
            adminArea.classList.add('hidden');
            baseDeDados = [];
            resultsList.innerHTML = '';
        });
    }

    async function carregarDadosDaNuvem() {
        statusMsg.innerText = "A carregar tabela da nuvem...";
        try {
            const docSnap = await getDoc(doc(db, "catalogo", "precos"));
            if (docSnap.exists()) {
                const dados = docSnap.data();
                baseDeDados = dados.produtos || [];
                lastUpdateText.innerText = `Última atualização: ${dados.dataAtualizacao}`;
                statusMsg.innerText = "";
            } else {
                statusMsg.innerText = "A tabela na nuvem está vazia.";
            }
        } catch (error) {
            console.error(error);
            statusMsg.style.color = "red";
            statusMsg.innerText = "Erro ao carregar dados do Firebase.";
        }
        renderizarCarrinho();
    }

    if (btnToggleAdmin) {
        btnToggleAdmin.addEventListener('click', () => {
            adminArea.classList.toggle('hidden');
            errorLog.classList.add('hidden');
            statusMsg.innerText = '';
        });
    }

    // BOTÃO PARA BAIXAR A TABELA COMPLETA EM EXCEL
    if (btnDownloadBase) {
        btnDownloadBase.addEventListener('click', () => {
            if (baseDeDados.length === 0) {
                alert("Não há dados carregados para baixar.");
                return;
            }

            const agrupados = {};
            baseDeDados.forEach(prod => {
                if (!agrupados[prod.codigoBase]) {
                    agrupados[prod.codigoBase] = {
                        codigoBase: prod.codigoBase,
                        nome: prod.nome,
                        variacoes: []
                    };
                }
                let finalCodeNumber = prod.codigo.replace(prod.codigoBase, '').trim();
                agrupados[prod.codigoBase].variacoes.push(`${finalCodeNumber} * ${prod.embalagem} ${prod.preco}`);
            });

            const linhasExcel = [];
            Object.values(agrupados).forEach(g => {
                let col1 = `${g.codigoBase} ${g.nome}`;
                let col2 = g.variacoes.join(' | ');
                linhasExcel.push([col1, col2]);
            });

            const ws = XLSX.utils.aoa_to_sheet(linhasExcel);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, "TabelaPrecos");

            XLSX.writeFile(wb, `tabela_precos_completa_${new Date().toISOString().slice(0, 10)}.xlsx`);
        });
    }

    if (btnUpload) {
        btnUpload.addEventListener('click', () => {
            const file = fileInput.files[0];
            if (!file) { alert("Selecione um ficheiro Excel primeiro."); return; }

            const reader = new FileReader();
            reader.onload = async (e) => {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                const worksheet = workbook.Sheets[workbook.SheetNames[0]];
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

                const res = processarDados(jsonData);
                const dataAtual = new Date().toLocaleString('pt-BR');

                statusMsg.style.color = "blue";
                statusMsg.innerText = "A guardar na nuvem (protegido)...";

                try {
                    await setDoc(doc(db, "catalogo", "precos"), {
                        produtos: res.produtos,
                        dataAtualizacao: dataAtual
                    });

                    baseDeDados = res.produtos;
                    lastUpdateText.innerText = `Última atualização: ${dataAtual}`;
                    statusMsg.style.color = "green";
                    statusMsg.innerText = `Sucesso! ${res.produtos.length} variações guardadas.`;

                    if (res.erros.length > 0) {
                        errorLog.classList.remove('hidden');
                        errorLog.innerText = "Atenção! Linhas com erro:\n\n" + res.erros.join('\n');
                    } else {
                        errorLog.classList.add('hidden');
                        setTimeout(() => { adminArea.classList.add('hidden'); }, 3000);
                    }
                } catch (error) {
                    console.error(error);
                    statusMsg.style.color = "red";
                    statusMsg.innerText = "Erro: Sem permissão ou falha ao gravar na nuvem.";
                }
            };
            reader.readAsArrayBuffer(file);
        });
    }

    function processarDados(rows) {
        let produtos = [];
        let erros = [];
        for (let i = 0; i < rows.length; i++) {
            let col1 = String(rows[i][0] || '').trim();
            let col2 = String(rows[i][1] || '').trim();
            if (!col1 && !col2) continue;
            const matchCol1 = col1.match(/^([A-Za-z]{2}\s\d{7})[\s-]*(.*)$/);
            if (!matchCol1) {
                if (i === 0) continue;
                erros.push(`Linha ${i + 1} - Produto mal formatado: "${col1}"`);
                continue;
            }
            let baseCode = matchCol1[1];
            let nomeProduto = matchCol1[2];
            let variacoes = col2.split('|');
            variacoes.forEach(variacao => {
                const matchCol2 = variacao.trim().match(/^([A-Za-z0-9]{2})[^\w]*?(.*?)\s*(R\$.*)$/i);
                if (matchCol2) {
                    let finalCodeNumber = matchCol2[1];
                    let embalagem = matchCol2[2].replace(/\*/g, '').trim();
                    let preco = matchCol2[3];
                    let codigoCompleto = `${baseCode}${finalCodeNumber}`;
                    produtos.push({
                        codigoBase: baseCode, codigo: codigoCompleto,
                        codigoBusca: codigoCompleto.replace(/\s/g, '').toLowerCase(),
                        nome: nomeProduto, embalagem: embalagem, preco: preco
                    });
                } else {
                    if (variacao.trim() !== '') {
                        erros.push(`Linha ${i + 1} - Preço mal formatado: "${variacao.trim()}"`);
                    }
                }
            });
        }
        return { produtos, erros };
    }

    // =============== BUSCA ===============
    searchInput.addEventListener('input', () => {
        if (searchInput.value.trim().length > 0) btnClear.classList.remove('hidden');
        else { btnClear.classList.add('hidden'); resultsList.innerHTML = ''; }
    });

    btnClear.addEventListener('click', () => {
        searchInput.value = ''; btnClear.classList.add('hidden');
        resultsList.innerHTML = ''; searchInput.focus();
    });

    btnSearch.addEventListener('click', realizarBusca);
    searchInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') realizarBusca(); });

    function realizarBusca() {
        const query = searchInput.value.trim().toLowerCase();
        resultsList.innerHTML = '';

        if (baseDeDados.length === 0) { resultsList.innerHTML = '<li><p>Nenhum dado carregado.</p></li>'; return; }
        if (query === '') return;

        const queryLimpa = query.replace(/\s/g, '');
        const isBuscaLinha = /^\d+$/.test(queryLimpa);

        const resultados = baseDeDados.filter(prod => {
            if (isBuscaLinha) {
                const apenasNumeros = prod.codigo.replace(/^[A-Za-z\s]+/, '').replace(/\s/g, '').toLowerCase();
                return apenasNumeros.startsWith(queryLimpa) || prod.codigoBusca.includes(queryLimpa);
            } else {
                return prod.codigoBusca.includes(queryLimpa) ||
                       prod.nome.toLowerCase().includes(query) ||
                       prod.codigoBase.toLowerCase().replace(/\s/g, '').includes(queryLimpa);
            }
        });

        if (resultados.length === 0) { resultsList.innerHTML = '<li><p>Nenhum produto encontrado.</p></li>'; return; }

        const produtosAgrupados = {};
        resultados.forEach(prod => {
            if (!produtosAgrupados[prod.codigoBase]) {
                produtosAgrupados[prod.codigoBase] = { nome: prod.nome, codigoBase: prod.codigoBase, variacoes: [] };
            }
            produtosAgrupados[prod.codigoBase].variacoes.push(prod);
        });

        Object.values(produtosAgrupados).forEach(grupo => {
            const li = document.createElement('li');
            li.className = 'result-item';
            let htmlCard = `<h3>${grupo.nome}</h3><span class="base-code">Linha Base: ${grupo.codigoBase}</span><ul class="variant-list">`;
            grupo.variacoes.forEach(v => {
                htmlCard += `
                    <li class="variant-item">
                        <div class="variant-info">
                            <strong>${v.embalagem}</strong><br>
                            <span class="code-tag">${v.codigo}</span>
                        </div>
                        <div class="variant-actions">
                            <span class="price-tag">${v.preco}</span>
                            <button class="btn-add" title="Adicionar"
                                data-codigo="${v.codigo}"
                                data-nome="${grupo.nome}"
                                data-embalagem="${v.embalagem}"
                                data-preco="${v.preco}">+</button>
                        </div>
                    </li>
                `;
            });
            htmlCard += `</ul>`;
            li.innerHTML = htmlCard;
            resultsList.appendChild(li);
        });
    }

    // =============== MODAL DE ADIÇÃO / EDIÇÃO ===============
    resultsList.addEventListener('click', (e) => {
        if (e.target.classList.contains('btn-add')) {
            const btn = e.target;
            itemPendente = {
                codigo: btn.dataset.codigo,
                nome: btn.dataset.nome,
                embalagem: btn.dataset.embalagem,
                precoOriginalString: btn.dataset.preco,
                editIndex: -1
            };
            document.getElementById('modal-product-name').innerText = `[${itemPendente.codigo}] ${itemPendente.nome} (${itemPendente.embalagem})`;
            inputQty.value = 1;
            inputDiscount.value = 0;
            if (inputTax) inputTax.value = 0;
            modal.classList.remove('hidden');
            inputQty.focus();
        }
    });

    btnModalCancel.addEventListener('click', () => { modal.classList.add('hidden'); itemPendente = null; });

    btnModalConfirm.addEventListener('click', () => {
        if (!itemPendente) return;

        const qtd = parseInt(inputQty.value) || 1;
        let desc = parseFloat(inputDiscount.value) || 0;
        if (desc < 0) desc = 0;
        if (desc > 100) desc = 100;

        let imp = inputTax ? (parseFloat(inputTax.value) || 0) : 0;
        if (imp < 0) imp = 0;

        let valorBaseNum = parseFloat(itemPendente.precoOriginalString.replace('R$', '').replace(/\./g, '').replace(',', '.').trim());
        let valorComDesconto = valorBaseNum * (1 - (desc / 100));
        let valorTotalLinha = valorComDesconto * qtd;

        if (itemPendente.editIndex !== undefined && itemPendente.editIndex !== -1) {
            let idx = itemPendente.editIndex;
            carrinho[idx].quantidade = qtd;
            carrinho[idx].descontoAplicado = desc;
            carrinho[idx].impostoAplicado = imp;
            carrinho[idx].valorUnitarioFinal = valorComDesconto;
            carrinho[idx].valorTotalLinha = valorTotalLinha;
        } else {
            const indexExistente = carrinho.findIndex(item => item.codigo === itemPendente.codigo);
            if (indexExistente !== -1) {
                alert('Este item já está no carrinho! Pode editar o desconto, imposto ou quantidade diretamente na lista.');
                modal.classList.add('hidden');
                itemPendente = null;
                return;
            }

            carrinho.push({
                codigo: itemPendente.codigo,
                nome: itemPendente.nome,
                embalagem: itemPendente.embalagem,
                precoOriginalString: itemPendente.precoOriginalString,
                quantidade: qtd,
                descontoAplicado: desc,
                impostoAplicado: imp,
                valorUnitarioFinal: valorComDesconto,
                valorTotalLinha: valorTotalLinha
            });
        }

        localStorage.setItem('carrinhoCotacao', JSON.stringify(carrinho));
        renderizarCarrinho();
        modal.classList.add('hidden');
        itemPendente = null;
    });

    // =============== CARRINHO E CONTROLO DE ITENS ===============
    cartList.addEventListener('click', (e) => {
        const index = e.target.dataset.index;
        if (e.target.classList.contains('btn-remove')) {
            carrinho.splice(index, 1);
        }
        else if (e.target.classList.contains('btn-qty-plus')) {
            carrinho[index].quantidade++;
            carrinho[index].valorTotalLinha = carrinho[index].quantidade * carrinho[index].valorUnitarioFinal;
        }
        else if (e.target.classList.contains('btn-qty-minus')) {
            if (carrinho[index].quantidade > 1) {
                carrinho[index].quantidade--;
                carrinho[index].valorTotalLinha = carrinho[index].quantidade * carrinho[index].valorUnitarioFinal;
            }
        }
        else if (e.target.classList.contains('btn-edit-item')) {
            const item = carrinho[index];
            itemPendente = {
                codigo: item.codigo,
                nome: item.nome,
                embalagem: item.embalagem,
                precoOriginalString: item.precoOriginalString,
                editIndex: index
            };
            document.getElementById('modal-product-name').innerText = `[${item.codigo}] ${item.nome} (${item.embalagem})`;
            inputQty.value = item.quantidade;
            inputDiscount.value = item.descontoAplicado;
            if (inputTax) inputTax.value = item.impostoAplicado || 0;
            modal.classList.remove('hidden');
            inputQty.focus();
            return;
        } else {
            return;
        }

        localStorage.setItem('carrinhoCotacao', JSON.stringify(carrinho));
        renderizarCarrinho();
    });

    function renderizarCarrinho() {
        cartList.innerHTML = '';

        if (carrinho.length === 0) {
            cartList.innerHTML = '<li><p class="empty-cart">Seu carrinho está vazio.</p></li>';
            cartCount.innerText = '(0)';
            if (cartTotal) cartTotal.innerText = 'R$ 0,00';
            if (cartTotalIpi) cartTotalIpi.innerText = 'R$ 0,00';
            return;
        }

        cartCount.innerText = `(${carrinho.length})`;
        calcularTotaisCotacao();

        carrinho.forEach((item, index) => {
            const li = document.createElement('li');
            li.className = 'cart-item';
            const calc = obterValoresItem(item);

            let htmlDesconto = item.descontoAplicado > 0 ? `<span class="cart-discount" style="color: #e67e22; font-weight: bold;">(-${item.descontoAplicado}%)</span>` : '';
            let htmlImposto = calc.impPerc > 0 ? `<span style="color: #0056b3; font-weight: bold;">(+${calc.impPerc}% imp.)</span>` : '';

            li.innerHTML = `
                <div style="flex: 1;">
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <span class="cart-item-title">${item.nome}</span>
                        <button class="btn-edit-item" data-index="${index}" title="Editar quantidade, desconto ou imposto" style="background: #ffc107; border: none; border-radius: 3px; padding: 2px 6px; font-size: 11px; cursor: pointer; font-weight: bold;">✏️ Editar</button>
                    </div>
                    <span class="cart-item-code">${item.codigo} | ${item.embalagem}</span>
                    <div style="display: flex; align-items: center; gap: 8px; margin-top: 4px; flex-wrap: wrap;">
                        <div class="cart-qty-controls">
                            <button class="btn-qty-minus" data-index="${index}">-</button>
                            <span>${item.quantidade}x</span>
                            <button class="btn-qty-plus" data-index="${index}">+</button>
                        </div>
                        <div>${formatarMoeda(calc.unitLiq)} ${htmlDesconto} ${htmlImposto}</div>
                    </div>
                    <div style="font-size: 12px; color: #555; margin-top: 2px;">Unit. c/ imposto: ${formatarMoeda(calc.unitComImposto)}</div>
                    <span class="cart-price-total">${formatarMoeda(calc.totalLiquidoLinha)}</span>
                </div>
                <button class="btn-remove" data-index="${index}" title="Remover item">X</button>
            `;
            cartList.appendChild(li);
        });
    }

    btnClearCart.addEventListener('click', () => {
        if (confirm('Deseja esvaziar a cotação?')) {
            carrinho = [];
            localStorage.setItem('carrinhoCotacao', JSON.stringify(carrinho));
            renderizarCarrinho();
        }
    });

    btnCopyCart.addEventListener('click', () => {
        if (carrinho.length === 0) { alert('Adicione produtos!'); return; }
        const { totalComImposto } = calcularTotaisCotacao();
        let textoCopia = "🛒 LISTA DE COTAÇÃO:\n\n";

        carrinho.forEach(item => {
            const calc = obterValoresItem(item);
            textoCopia += `${formatarTituloItem(item)}\n`;
            textoCopia += `Qtd: ${calc.qtd}\n`;
            textoCopia += `Valor unitário: ${formatarMoeda(calc.unitLiq)}\n`;
            textoCopia += `Valor unitario com imposto: ${formatarMoeda(calc.unitComImposto)}\n`;
            textoCopia += `Total Liquido: ${formatarMoeda(calc.totalLiquidoLinha)}\n\n`;
        });

        textoCopia += `TOTAL COM IMPOSTO: ${formatarMoeda(totalComImposto)}\n\n`;
        textoCopia += "*Itens sem impostos calculados.\n";
        textoCopia += "*Frete FOB (Por conta do cliente).";

        navigator.clipboard.writeText(textoCopia).then(() => {
            const textoOriginal = btnCopyCart.innerText;
            btnCopyCart.innerText = 'Copiado! ✅';
            setTimeout(() => { btnCopyCart.innerText = textoOriginal; }, 2000);
        });
    });

    btnExportCsv.addEventListener('click', () => {
        if (carrinho.length === 0) { alert('Adicione produtos!'); return; }
        const { totalLiquido, totalComImposto } = calcularTotaisCotacao();
        let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
        csvContent += "Código;Nome;Embalagem;Quantidade;Valor Unitário Líquido (R$);Imposto (%);Valor Unitário c/ Imposto (R$);Total Líquido (R$)\n";

        carrinho.forEach(item => {
            const calc = obterValoresItem(item);
            let nomeStr = `"${item.nome}"`;
            let unitLiqStr = calc.unitLiq.toFixed(2).replace('.', ',');
            let impStr = calc.impPerc.toString().replace('.', ',');
            let unitImpStr = calc.unitComImposto.toFixed(2).replace('.', ',');
            let totalLiqStr = calc.totalLiquidoLinha.toFixed(2).replace('.', ',');
            csvContent += `${item.codigo};${nomeStr};${item.embalagem};${calc.qtd};${unitLiqStr};${impStr};${unitImpStr};${totalLiqStr}\n`;
        });

        csvContent += `\nTotal Líquido;;;;;;;${totalLiquido.toFixed(2).replace('.', ',')}\n`;
        csvContent += `TOTAL COM IMPOSTO;;;;;;;${totalComImposto.toFixed(2).replace('.', ',')}\n`;
        csvContent += "\n\"*Itens sem impostos calculados.\";;;;;;;\n";
        csvContent += "\"*Frete FOB (Por conta do cliente).\";;;;;;;\n";

        const link = document.createElement("a");
        link.setAttribute("href", encodeURI(csvContent));
        link.setAttribute("download", `cotacao_${new Date().getTime()}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });

    function lerArquivoComoDataUrl(file) {
        return new Promise((resolve) => {
            if (!file) {
                resolve(null);
                return;
            }
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.onerror = () => resolve(null);
            reader.readAsDataURL(file);
        });
    }

    async function carregarImagemFallback(caminho) {
        try {
            const resp = await fetch(caminho);
            if (!resp.ok) return null;
            const blob = await resp.blob();
            return await new Promise((resolve) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.onerror = () => resolve(null);
                reader.readAsDataURL(blob);
            });
        } catch {
            return null;
        }
    }

    function detectarFormatoImagem(dataUrl) {
        if (!dataUrl || typeof dataUrl !== 'string') return 'PNG';
        if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) return 'JPEG';
        if (dataUrl.startsWith('data:image/webp')) return 'WEBP';
        return 'PNG';
    }

    if (btnExportPdf) {
        btnExportPdf.addEventListener('click', async () => {
            if (carrinho.length === 0) {
                alert('Adicione produtos antes de gerar o PDF!');
                return;
            }

            if (!window.jspdf || !window.jspdf.jsPDF) {
                alert('Biblioteca de PDF não carregada. Verifique o script jsPDF no index.html.');
                return;
            }

            const { jsPDF } = window.jspdf;
            const docPdf = new jsPDF({ unit: 'mm', format: 'a4' });
            const { totalLiquido, totalComImposto } = calcularTotaisCotacao();

            const fileMinha = logoMinhaFile && logoMinhaFile.files[0] ? logoMinhaFile.files[0] : null;
            const fileRep = logoRepresentadaFile && logoRepresentadaFile.files[0] ? logoRepresentadaFile.files[0] : null;

            const logoMinha = fileMinha
                ? await lerArquivoComoDataUrl(fileMinha)
                : await carregarImagemFallback('./logo-minha.png');

            const logoRep = fileRep
                ? await lerArquivoComoDataUrl(fileRep)
                : await carregarImagemFallback('./logo-representada.png');

            let y = 14;

            if (logoMinha) {
                docPdf.addImage(logoMinha, detectarFormatoImagem(logoMinha), 15, y, 30, 15);
            }
            if (logoRep) {
                docPdf.addImage(logoRep, detectarFormatoImagem(logoRep), 165, y, 30, 15);
            }

            docPdf.setFont('helvetica', 'bold');
            docPdf.setFontSize(13);
            docPdf.text('ORÇAMENTO / COTAÇÃO', 105, y + 6, { align: 'center' });

            docPdf.setFont('helvetica', 'normal');
            docPdf.setFontSize(9);
            const dataHoje = new Date().toLocaleDateString('pt-BR');
            docPdf.text(`Data: ${dataHoje}`, 105, y + 12, { align: 'center' });

            y += 22;
            docPdf.setDrawColor(190);
            docPdf.line(15, y, 195, y);
            y += 7;

            docPdf.setFontSize(10);

            carrinho.forEach((item) => {
                if (y > 250) {
                    docPdf.addPage();
                    y = 18;
                }

                const calc = obterValoresItem(item);

                docPdf.setFont('helvetica', 'bold');
                docPdf.text(formatarTituloItem(item), 15, y);
                y += 5;

                docPdf.setFont('helvetica', 'normal');
                docPdf.text(`Qtd: ${calc.qtd}`, 15, y);
                y += 5;
                docPdf.text(`Valor unitário: ${formatarMoeda(calc.unitLiq)}`, 15, y);
                y += 5;
                docPdf.text(`Valor unitario com imposto: ${formatarMoeda(calc.unitComImposto)}`, 15, y);
                y += 5;
                docPdf.text(`Total Liquido: ${formatarMoeda(calc.totalLiquidoLinha)}`, 15, y);
                y += 8;
            });

            if (y > 240) {
                docPdf.addPage();
                y = 18;
            }

            docPdf.line(15, y, 195, y);
            y += 7;

            docPdf.setFont('helvetica', 'bold');
            docPdf.setFontSize(11);
            docPdf.text(`Total Liquido: ${formatarMoeda(totalLiquido)}`, 15, y);
            y += 6;
            docPdf.text(`TOTAL COM IMPOSTO: ${formatarMoeda(totalComImposto)}`, 15, y);
            y += 9;

            docPdf.setFont('helvetica', 'normal');
            docPdf.setFontSize(9);
            docPdf.text('*Itens sem impostos calculados.', 15, y);
            y += 5;
            docPdf.text('*Frete FOB (Por conta do cliente).', 15, y);

            docPdf.save(`orcamento_${new Date().toISOString().slice(0, 10)}.pdf`);
        });
    }
});