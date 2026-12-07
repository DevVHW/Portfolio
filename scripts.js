// ==========================================================
// Portfólio - Victhor Hugo
// Efeito "página sendo montada": alguns cursores coloridos (agentes)
// constroem cada bloco marcado com data-b enquanto você rola a página.
// Tudo em JavaScript puro, sem bibliotecas. O conteúdo já está no HTML,
// então sem JS (ou com movimento reduzido) a página aparece normalmente.
// ==========================================================

// ---------------------------------------------------------- Menu e header

const header = document.getElementById('header');
const nav = document.querySelector('.navbar');
const menuHamburguer = document.querySelector('.menu-hamburguer');

menuHamburguer.addEventListener('click', () => {
    const aberto = nav.classList.toggle('active');
    menuHamburguer.setAttribute('aria-expanded', String(aberto));
});

document.querySelectorAll('.navbar-links a').forEach((link) => {
    link.addEventListener('click', () => {
        nav.classList.remove('active');
        menuHamburguer.setAttribute('aria-expanded', 'false');
    });
});

function atualizarHeader() {
    header.classList.toggle('scrolled', window.scrollY > 10);
}
window.addEventListener('scroll', atualizarHeader, { passive: true });
atualizarHeader();

// Brilho do hero acompanha o mouse.
// A posição é calculada em relação ao próprio brilho (que ocupa a largura toda da tela),
// assim o centro da luz fica exatamente embaixo do cursor.
const hero = document.querySelector('.hero');
const brilho = document.querySelector('.hero-brilho');
window.addEventListener('pointermove', (e) => {
    const r = brilho.getBoundingClientRect();
    if (e.clientY > r.bottom) return; // mouse abaixo do hero: deixa a luz onde está
    brilho.style.setProperty('--mx', `${e.clientX - r.left}px`);
    brilho.style.setProperty('--my', `${e.clientY - r.top}px`);
}, { passive: true });

// ---------------------------------------------------------- Cursores

(() => {
    const movimentoReduzido = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const telaPequena = matchMedia('(max-width: 640px)').matches;

    const AGENTES = [
        { nome: 'planner', cor: '#ff8a5c' },
        { nome: 'designer', cor: '#c792ff' },
        { nome: 'coder', cor: '#7bd88f' },
        { nome: 'reviewer', cor: '#ffd166' },
    ].slice(0, telaPequena ? 3 : 4);

    const camada = document.querySelector('.camada-cursores');
    const barra = document.querySelector('.barra-agentes');
    const pontos = barra.querySelector('.agentes-pontos');
    const status = barra.querySelector('.agentes-status');
    const botaoPular = barra.querySelector('.botao-pular');
    const botaoRefazer = barra.querySelector('.botao-refazer');

    // Desenho da setinha do cursor
    const SETA = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 2v14.5l4-3.7 2.7 5.8 2.6-1.1-2.7-5.7H15z" fill="var(--c)" stroke="#0a0f1a" stroke-width="1.4" stroke-linejoin="round"/></svg>';

    // ------------------------------------------------ utilidades
    const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
    const limitar = (v, min, max) => Math.min(max, Math.max(min, v));
    const suavizar = (t) => (t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

    // Executa passo(t) com t indo de 0 a 1 durante `duracao` ms.
    // Para no meio (retorna false) se continua() virar false.
    function animar(duracao, passo, continua = () => true) {
        return new Promise((resolve) => {
            const inicio = performance.now();
            function quadro(agora) {
                if (!continua()) return resolve(false);
                const t = Math.min(1, (agora - inicio) / duracao);
                passo(t);
                if (t < 1) requestAnimationFrame(quadro);
                else resolve(true);
            }
            requestAnimationFrame(quadro);
        });
    }

    // Posição do elemento em relação à página inteira (não só à tela)
    function posicao(el) {
        const r = el.getBoundingClientRect();
        return { x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height };
    }

    // ------------------------------------------------ blocos (tarefas)
    const blocos = [...document.querySelectorAll('[data-b]')].map((el) => ({
        el,
        tipo: el.dataset.b,
        pai: null,
        estado: 'pendente', // pendente -> trabalhando -> pronto
        visto: false,
        nome: '',
    }));
    const blocoDe = new Map(blocos.map((b) => [b.el, b]));

    blocos.forEach((b) => {
        const paiEl = b.el.parentElement.closest('[data-b]');
        b.pai = paiEl ? blocoDe.get(paiEl) : null;
        const classe = [...b.el.classList].find((c) => !['on', 'entrando'].includes(c));
        b.nome = b.el.tagName.toLowerCase() + (classe ? `.${classe}` : '');
    });

    const prontos = () => blocos.filter((b) => b.estado === 'pronto').length;

    // ------------------------------------------------ digitação
    const digitacoes = new Map();

    function digitar(el, duracao, cor) {
        const partes = [];
        let total = 0;
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            partes.push({ no: n, texto: n.nodeValue, inicio: total });
            total += n.nodeValue.length;
        }
        const job = { el, partes, cancelado: false };
        digitacoes.set(el, job);

        // Trava a altura para a página não "pular" enquanto digita
        el.style.minHeight = `${el.getBoundingClientRect().height}px`;
        el.style.setProperty('--c', cor);
        el.classList.add('digitando');
        partes.forEach((p) => { p.no.nodeValue = ''; });

        return animar(duracao, (t) => {
            const mostrar = Math.round(total * t);
            for (const p of partes) {
                p.no.nodeValue = p.texto.slice(0, limitar(mostrar - p.inicio, 0, p.texto.length));
            }
        }, () => !job.cancelado).then(() => finalizarDigitacao(job));
    }

    function finalizarDigitacao(job) {
        job.cancelado = true;
        job.partes.forEach((p) => { p.no.nodeValue = p.texto; });
        job.el.style.minHeight = '';
        job.el.classList.remove('digitando');
        digitacoes.delete(job.el);
    }

    const finalizarTodasDigitacoes = () => [...digitacoes.values()].forEach(finalizarDigitacao);

    // ------------------------------------------------ agentes
    const agentes = AGENTES.map((def) => {
        const el = document.createElement('div');
        el.className = 'agente sumido';
        el.style.setProperty('--c', def.cor);
        el.innerHTML = `${SETA}<span class="nome">${def.nome} <em></em></span>`;
        camada.append(el);

        const ponto = document.createElement('li');
        ponto.style.setProperty('--c', def.cor);
        pontos.append(ponto);

        return { ...def, el, ponto, tarefa: el.querySelector('em'), x: 0, y: 0, ocupado: false, parado: false, ficha: 0 };
    });

    function colocar(a, x, y) {
        a.x = x;
        a.y = y;
        a.el.style.transform = `translate(${x - 3}px, ${y - 2}px)`;
        // Perto da borda direita, o nome vai para o outro lado da seta
        a.el.classList.toggle('virado', x - scrollX > innerWidth - 180);
    }

    // Quanto mais blocos visíveis esperando, mais rápido os cursores trabalham
    function velocidade() {
        const fila = blocos.filter((b) => b.estado === 'pendente' && b.visto).length;
        return 1 + limitar(fila / 6, 0, 2.4);
    }

    // Move o cursor fazendo uma pequena curva, como uma mão de verdade
    function mover(a, x, y, continua, lento = 1) {
        let dx = x - a.x;
        let dy = y - a.y;
        let dist = Math.hypot(dx, dy);

        // Se o destino está muito longe (a pessoa rolou), entra pela borda da tela
        if (dist > innerHeight) {
            const k = (innerHeight * .5) / dist;
            colocar(a, x - dx * k, y - dy * k);
            dx = x - a.x;
            dy = y - a.y;
            dist = Math.hypot(dx, dy);
        }

        const x0 = a.x;
        const y0 = a.y;
        const px = dist ? -dy / dist : 0;
        const py = dist ? dx / dist : 0;
        const curva = (Math.random() - .5) * .4 * dist;
        const duracao = (limitar(250 + dist * .45, 300, 850) * lento) / velocidade();

        return animar(duracao, (t) => {
            const e = suavizar(t);
            const c = Math.sin(Math.PI * e) * curva;
            colocar(a, x0 + dx * e + px * c, y0 + dy * e + py * c);
        }, continua);
    }

    function criarSelecao(cor, texto) {
        const s = document.createElement('div');
        s.className = 'selecao';
        s.style.setProperty('--c', cor);
        s.innerHTML = '<i></i><i></i><i></i><i></i><b></b>';
        s.querySelector('b').textContent = texto;
        camada.append(s);
        return s;
    }

    function posicionarSelecao(s, x, y, w, h) {
        s.style.transform = `translate(${x}px, ${y}px)`;
        s.style.width = `${Math.max(1, w)}px`;
        s.style.height = `${Math.max(1, h)}px`;
    }

    // ------------------------------------------------ fila de trabalho
    let rodada = 0;
    let rodando = false;
    let inicio = 0;
    let tempoTotal = 0;

    async function trabalhar(a, b) {
        const minhaRodada = rodada;
        const ficha = ++a.ficha;
        const continua = () => minhaRodada === rodada && a.ficha === ficha;

        a.ocupado = true;
        a.parado = false;
        b.estado = 'trabalhando';
        a.tarefa.textContent = b.nome;
        a.ponto.classList.add('ocupado');
        atualizarStatus();

        // 1. vai até o canto do bloco
        let r = posicao(b.el);
        if (!(await mover(a, r.x, r.y, continua))) return;

        // 2. arrasta a caixa de seleção
        r = posicao(b.el);
        const sel = criarSelecao(a.cor, `${b.nome} · ${Math.round(r.w)}×${Math.round(r.h)}`);
        const arrastou = await animar(limitar(200 + (r.w + r.h) * .22, 260, 540) / velocidade(), (t) => {
            const e = suavizar(t);
            posicionarSelecao(sel, r.x, r.y, r.w * e, r.h * e);
            colocar(a, r.x + r.w * e, r.y + r.h * e);
        }, continua);
        if (!arrastou) { sel.remove(); return; }

        // 3. constrói o bloco
        b.el.style.setProperty('--c', a.cor);
        b.el.classList.add('on');
        if (b.tipo === 'text') {
            await digitar(b.el, limitar(b.el.textContent.trim().length * 7, 250, 1100) / velocidade(), a.cor);
        } else {
            b.el.classList.add('entrando');
            await esperar((b.tipo === 'media' ? 520 : 380) / velocidade());
        }
        if (!continua()) { sel.remove(); return; }

        // 4. solta
        sel.classList.add('saindo');
        setTimeout(() => sel.remove(), 300);
        b.estado = 'pronto';
        a.ocupado = false;
        a.tarefa.textContent = '';
        a.ponto.classList.remove('ocupado');
        verificarFim();
        distribuir();
    }

    // Próximo bloco na ordem de leitura; um bloco espera o "pai" ficar pronto
    function proximaTarefa() {
        return blocos.find((b) => b.estado === 'pendente' && b.visto && (!b.pai || b.pai.estado === 'pronto'));
    }

    function distribuir() {
        if (!rodando) return;
        for (const a of agentes) {
            if (a.ocupado) continue;
            const b = proximaTarefa();
            if (b) trabalhar(a, b);
            else descansar(a);
        }
        atualizarStatus();
    }

    // Cursor sem tarefa fica passeando dentro da tela
    function descansar(a) {
        if (a.ocupado || a.parado) return;
        const minhaRodada = rodada;
        const ficha = ++a.ficha;
        a.parado = true;
        const x = scrollX + innerWidth * (.2 + Math.random() * .6);
        const y = scrollY + innerHeight * (.25 + Math.random() * .5);
        mover(a, x, y, () => minhaRodada === rodada && a.ficha === ficha, 2.4);
    }

    function verificarFim() {
        if (!rodando || prontos() < blocos.length) return;
        rodando = false;
        tempoTotal = performance.now() - inicio;
        const minhaRodada = rodada;
        setTimeout(() => {
            if (minhaRodada === rodada) agentes.forEach((a) => a.el.classList.add('sumido'));
        }, 600);
        atualizarStatus();
    }

    function atualizarStatus() {
        const feitos = prontos();
        const total = blocos.length;
        const ocupados = agentes.filter((a) => a.ocupado).length;
        const terminou = feitos === total;

        barra.classList.toggle('concluida', terminou);
        if (terminou) {
            status.textContent = `página montada · ${total} blocos · ${(tempoTotal / 1000).toFixed(1)}s`;
        } else if (ocupados) {
            status.textContent = `${ocupados} cursores montando · ${feitos}/${total}`;
        } else {
            status.textContent = `role para continuar · ${feitos}/${total}`;
        }
        botaoPular.hidden = terminou;
        botaoRefazer.hidden = !terminou;
    }

    // Um bloco vira tarefa quando aparece na tela
    const observador = new IntersectionObserver((entradas) => {
        let mudou = false;
        for (const e of entradas) {
            if (!e.isIntersecting) continue;
            const b = blocoDe.get(e.target);
            if (b && !b.visto) { b.visto = true; mudou = true; }
            observador.unobserve(e.target);
        }
        if (mudou) distribuir();
    }, { rootMargin: '0px 0px -5% 0px' });

    // Depois de rolar, cursores parados que ficaram para trás voltam para a tela
    let timerRolagem;
    window.addEventListener('scroll', () => {
        clearTimeout(timerRolagem);
        timerRolagem = setTimeout(() => {
            if (!rodando) return;
            for (const a of agentes) {
                const foraDaTela = a.y < scrollY - 40 || a.y > scrollY + innerHeight + 40;
                if (!a.ocupado && foraDaTela) { a.parado = false; descansar(a); }
            }
        }, 150);
    }, { passive: true });

    function comecar() {
        rodada++;
        rodando = true;
        inicio = performance.now();
        tempoTotal = 0;
        // Os cursores saem dos pontinhos da barra
        agentes.forEach((a) => {
            const r = a.ponto.getBoundingClientRect();
            colocar(a, r.left + scrollX, r.top + scrollY);
            a.ocupado = false;
            a.parado = false;
            a.el.classList.remove('sumido');
        });
        blocos.forEach((b) => observador.observe(b.el));
        atualizarStatus();
    }

    // Mostra tudo de uma vez (botão "pular" ou movimento reduzido)
    function terminarAgora() {
        rodada++;
        finalizarTodasDigitacoes();
        camada.querySelectorAll('.selecao').forEach((s) => s.remove());
        blocos.forEach((b) => {
            observador.unobserve(b.el);
            b.el.classList.add('on');
            b.el.classList.remove('entrando');
            b.estado = 'pronto';
        });
        agentes.forEach((a) => {
            a.ocupado = false;
            a.tarefa.textContent = '';
            a.ponto.classList.remove('ocupado');
            a.el.classList.add('sumido');
        });
        rodando = false;
        tempoTotal = inicio ? performance.now() - inicio : 0;
        atualizarStatus();
    }

    function reiniciar() {
        rodada++;
        rodando = false;
        finalizarTodasDigitacoes();
        camada.querySelectorAll('.selecao').forEach((s) => s.remove());
        blocos.forEach((b) => {
            b.estado = 'pendente';
            b.visto = false;
            b.el.classList.remove('on', 'entrando');
        });
    }

    botaoPular.addEventListener('click', terminarAgora);
    botaoRefazer.addEventListener('click', () => {
        reiniciar();
        window.scrollTo({ top: 0, behavior: 'instant' });
        requestAnimationFrame(comecar);
    });

    // ------------------------------------------------ início
    if (movimentoReduzido) {
        terminarAgora();
    } else {
        // Espera as fontes carregarem para as caixas terem o tamanho certo
        Promise.race([document.fonts.ready, esperar(800)]).then(comecar);
    }
})();
