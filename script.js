(function () {
  'use strict';

  // Personagens de cada dificuldade (regras em modos.js).
  // Só entram personagens que têm imagem (lista em data.js).
  function baralhoDoModo(dificuldade) {
    if (dificuldade === 'facil') {
      // Fácil: só quem está no remake de 2024, com a imagem do remake
      return CHARACTERS
        .filter(c => MODOS.remake[c.name])
        .map(c => Object.assign({}, c, { img: MODOS.remake[c.name] }));
    }
    if (dificuldade === 'medio') {
      // Médio: anime, mangá e remake (sem quem só aparece em filme ou jogo)
      return CHARACTERS.filter(c => c.img && !MODOS.soFilmeOuJogo.includes(c.name));
    }
    // Difícil: tudo
    return CHARACTERS.filter(c => c.img);
  }

  function dificuldadeAtual() {
    return document.querySelector('input[name="dificuldade"]:checked').value;
  }

  // Dicas por personagem (lista em hints.js)
  const DICAS_TEXTO = (typeof DICAS !== 'undefined') ? DICAS : {};

  // Prendas para quem assiste (verdade ou desafio, com tema de Ranma 1/2)
  const PRENDAS = [
    'Verdade: qual é o seu personagem favorito de Ranma 1/2?',
    'Verdade: você já tentou imitar algum personagem da série? Qual?',
    'Desafio: faça o grito de guerra do Ranma por 10 segundos.',
    'Desafio: fale com a voz do Genma por 20 segundos, como um panda orgulhoso.',
    'Desafio: passe 15 segundos sem dizer a palavra "Ranma".',
    'Desafio: faça uma pose de luta séria, como se fosse ataque final.',
    'Verdade: você prefere o Ranma ou o Ryoga como amigo? Por quê?',
    'Desafio: imite um gato assustado, como o Ranma quando vê um gato.',
    'Desafio: dê um abraço em quem estiver ao seu lado e grite "Akane!".',
    'Verdade: quem você acha que seria a melhor escolha de noiva ou noivo para o Ranma?',
    'Desafio: fale como o Happosai procurando algo escondido, por 10 segundos.',
    'Desafio: conte até 10 em voz de Shampoo, com sotaque exagerado.'
  ];

  // Modo vidas: quantas respostas erradas o jogador aguenta
  const VIDAS_INICIAIS = 3;

  // Player do Spotify: a chave guarda o último link carregado
  const SPOTIFY_CHAVE = 'ranma-quiz-spotify';
  // Playlist que abre sempre, até alguém colar outra
  const SPOTIFY_PADRAO = 'https://open.spotify.com/embed/playlist/04czDQpBUcKMhEF2OJBg9L';
  const SPOTIFY_LINK = /(?:open\.spotify\.com\/(?:intl-[a-z]+\/)?|spotify:)(playlist|album|track|artist|show|episode)[/:]([A-Za-z0-9]{22})/;

  // Jogadores salvos no navegador (nome, melhor pontuação e partidas)
  const JOGADORES_CHAVE = 'ranma-quiz-jogadores';

  const $ = id => document.getElementById(id);
  const el = {
    nome: $('nome-jogador'),
    jogadores: $('jogadores'),
    btnSair: $('btn-sair'),
    btnInicio: $('btn-inicio'),
    btnLimpar: $('btn-limpar'),
    placar: $('placar'),
    inicio: $('tela-inicio'),
    jogo: $('tela-jogo'),
    fim: $('tela-fim'),
    comecar: $('btn-comecar'),
    opcaoTempo: $('opcao-tempo'),
    segundos: $('segundos'),
    alternaTema: $('alterna-tema'),
    modoRadios: document.querySelectorAll('input[name="modo"]'),
    infoTotal: $('info-total'),
    progresso: $('progresso'),
    pontos: $('pontos'),
    vidas: $('vidas'),
    cronometro: $('cronometro'),
    imagem: $('imagem'),
    form: $('form-resposta'),
    resposta: $('resposta'),
    enviar: $('form-resposta').querySelector('button[type="submit"]'),
    retorno: $('retorno'),
    punicao: $('punicao'),
    dica: $('dica'),
    btnDica: $('btn-dica'),
    proximo: $('btn-proximo'),
    prenda: $('btn-prenda'),
    desistir: $('btn-desistir'),
    prendaTexto: $('prenda-texto'),
    tituloFim: $('titulo-fim'),
    derrotaCaixa: $('derrota-caixa'),
    derrotaImg: $('derrota-img'),
    resumo: $('resumo'),
    reiniciar: $('btn-reiniciar'),
    tema: $('btn-tema'),
    formSpotify: $('form-spotify'),
    linkSpotify: $('link-spotify'),
    msgSpotify: $('msg-spotify'),
    playerSpotify: $('player-spotify'),
    boxSpotify: $('spotify-box')
  };

  let baralho = [];
  let indice = 0;
  let pontos = 0;
  let prendas = 0;
  let modo = 'corrido';
  let comPrendas = true;
  let comVidas = false;
  let vidas = VIDAS_INICIAIS;
  let fimPorVidas = false;
  let segundosMax = 20;
  let tempoRestante = 0;
  let intervalo = null;
  let inicioJogo = 0;
  let respondido = false;
  let pulado = false;
  let dicaUsada = false;
  let jogador = 'Jogador';
  let salvo = false;

  // Normaliza texto: sem acento, sem maiúscula, sem espaço nem pontuação
  function norm(texto) {
    return texto
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
  }

  // Respostas aceitas: nome completo, nome sem parênteses, apelidos e sobrenome
  function respostasAceitas(c) {
    const aceitas = new Set();
    const add = t => {
      const n = norm(t);
      if (n) aceitas.add(n);
    };
    add(c.name);
    const semParenteses = c.name.replace(/\(.*?\)/g, '').trim();
    add(semParenteses);
    c.aliases.forEach(add);
    const partes = semParenteses.split(/\s+/);
    if (partes.length >= 2) {
      add(partes[partes.length - 1]);
      if (partes.length === 2) add(partes[0]);
      if (partes.length >= 3) add(partes.slice(-2).join(' '));
    }
    return aceitas;
  }

  // Distância de edição (quantas letras trocar, sobrar ou faltar)
  function distancia(a, b) {
    let anterior = [];
    for (let j = 0; j <= b.length; j++) anterior[j] = j;
    for (let i = 1; i <= a.length; i++) {
      const atual = [i];
      for (let j = 1; j <= b.length; j++) {
        const custo = a[i - 1] === b[j - 1] ? 0 : 1;
        atual[j] = Math.min(anterior[j] + 1, atual[j - 1] + 1, anterior[j - 1] + custo);
      }
      anterior = atual;
    }
    return anterior[b.length];
  }

  // "Quase lá": errou só por uma ou duas letras de uma resposta aceita
  function quaseLa(texto, c) {
    if (texto.length < 3) return false;
    for (const aceita of respostasAceitas(c)) {
      const limite = aceita.length <= 4 ? 1 : 2;
      if (Math.abs(aceita.length - texto.length) > limite) continue;
      if (distancia(texto, aceita) <= limite) return true;
    }
    return false;
  }

  function embaralhar(lista) {
    const a = lista.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function formatar(segundos) {
    const m = Math.floor(segundos / 60);
    const s = segundos % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  function isFem() {
    return document.body.classList.contains('tema-fem');
  }

  function setTema(fem) {
    document.body.classList.toggle('tema-fem', fem);
    document.body.classList.toggle('tema-masc', !fem);
    el.tema.textContent = fem ? 'Tema: Feminino (trocar)' : 'Tema: Masculino (trocar)';
  }

  function mostrarTela(tela) {
    [el.inicio, el.jogo, el.fim].forEach(t => t.classList.remove('ativa'));
    tela.classList.add('ativa');
  }

  function pararTimer() {
    if (intervalo) {
      clearInterval(intervalo);
      intervalo = null;
    }
  }

  function atualizarRelogio() {
    if (modo === 'corrido') {
      const decorridos = Math.floor((Date.now() - inicioJogo) / 1000);
      el.cronometro.textContent = 'Tempo: ' + formatar(decorridos);
    } else if (modo === 'prefixado') {
      el.cronometro.textContent = 'Restam: ' + tempoRestante + 's';
    } else {
      el.cronometro.textContent = 'Sem tempo';
    }
  }

  // Corações: cheios para as vidas que restam, vazios para as perdidas
  function atualizarVidas() {
    el.vidas.hidden = !comVidas;
    if (comVidas) {
      el.vidas.textContent = 'Vidas: ' + '♥'.repeat(vidas) + '♡'.repeat(VIDAS_INICIAIS - vidas);
    }
  }

  // Frase de game over: aparece só quando o jogo acaba por falta de vidas
  function mostrarPunicao() {
    const p = PUNICOES[Math.floor(Math.random() * PUNICOES.length)];
    el.punicao.textContent = 'Você perdeu.. ' + p;
    el.punicao.hidden = false;
  }

  function lerJogadores() {
    try {
      return JSON.parse(localStorage.getItem(JOGADORES_CHAVE)) || {};
    } catch (e) {
      return {};
    }
  }

  function gravarJogadores(lista) {
    try {
      localStorage.setItem(JOGADORES_CHAVE, JSON.stringify(lista));
    } catch (e) {
      // Sem armazenamento no navegador: o resultado não fica salvo
    }
  }

  // Salva o resultado do jogador (uma vez por partida)
  function salvarResultado(vistos) {
    const lista = lerJogadores();
    const r = lista[jogador] || { melhor: 0, partidas: 0, total: 0 };
    if (!salvo) {
      salvo = true;
      r.partidas++;
      r.total += pontos;
      r.melhor = Math.max(r.melhor, pontos);
      r.ultimo = { pontos: pontos, vistos: vistos, data: new Date().toLocaleDateString('pt-BR') };
      lista[jogador] = r;
      gravarJogadores(lista);
    }
    return r;
  }

  // Lista na tela inicial os jogadores salvos; clicar num nome preenche o campo
  function renderJogadores() {
    const lista = lerJogadores();
    const nomes = Object.keys(lista);
    el.jogadores.textContent = '';
    el.btnLimpar.hidden = !nomes.length;
    if (!nomes.length) {
      el.jogadores.textContent = 'Nenhum jogador salvo ainda. Digite seu nome e jogue.';
      return;
    }
    const titulo = document.createElement('p');
    titulo.textContent = 'Jogadores salvos (clique para usar o nome):';
    el.jogadores.appendChild(titulo);
    nomes.forEach(nome => {
      const r = lista[nome];
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'btn btn-pequeno';
      b.textContent = nome + ': melhor ' + r.melhor + ', ' + r.partidas + ' partida(s)';
      b.addEventListener('click', () => {
        el.nome.value = nome;
        el.nome.focus();
      });
      el.jogadores.appendChild(b);
    });
  }

  function voltarInicio() {
    mostrarTela(el.inicio);
    renderJogadores();
  }

  // Apaga todos os jogadores e pontos salvos (pede confirmação antes)
  function limparJogadores() {
    if (!window.confirm('Apagar todos os jogadores e pontos salvos? Isso não pode ser desfeito.')) return;
    try {
      localStorage.removeItem(JOGADORES_CHAVE);
    } catch (e) {
      // Sem armazenamento no navegador: nada para apagar
    }
    renderJogadores();
  }

  // Sai no meio do jogo: salva os pontos feitos até aqui e volta à tela inicial
  function sair() {
    if (!baralho.length) return;
    pararTimer();
    if (!salvo) salvarResultado(indice);
    voltarInicio();
  }

  // Laterais fixas: Ranma (esquerda) e Ranma-chan (direita)
  const FUNDOS_ESQ = ['img/bg-masc.webp'];
  const FUNDOS_DIR = ['img/bg-fem.webp'];
  // Os demais personagens (fichas do anime, fundo transparente) ficam espalhados pela página toda
  const ESPALHADOS = [
    'img/fundo-ryoga.webp', 'img/fundo-akane.webp', 'img/fundo-ukyo.webp', 'img/fundo-shampoo.webp',
    'img/fundo-shampoo-gata.webp', 'img/fundo-pchan.webp', 'img/fundo-genma.webp', 'img/fundo-mousse.webp'
  ];
  function sortearFundos() {
    const sortear = lista => lista[Math.floor(Math.random() * lista.length)];
    document.querySelector('.lateral-esq').style.backgroundImage = "url('" + sortear(FUNDOS_ESQ) + "')";
    document.querySelector('.lateral-dir').style.backgroundImage = "url('" + sortear(FUNDOS_DIR) + "')";
    espalharFundos();
  }

  // Grade de 5 colunas x 4 linhas cobrindo a janela inteira; os personagens se repetem em ordem embaralhada
  function espalharFundos() {
    const colunas = 5, linhas = 4;
    const fila = [];
    for (let i = 0; i < colunas * linhas; i++) fila.push(ESPALHADOS[i % ESPALHADOS.length]);
    fila.sort(() => Math.random() - 0.5);
    const camada = document.createElement('div');
    camada.className = 'fundo-espalhado';
    camada.setAttribute('aria-hidden', 'true');
    let i = 0;
    for (let l = 0; l < linhas; l++) {
      for (let c = 0; c < colunas; c++) {
        const img = document.createElement('img');
        img.src = fila[i++];
        img.alt = '';
        img.style.left = ((c + 0.5) / colunas * 100 + (Math.random() * 8 - 4)) + '%';
        img.style.top = ((l + 0.5) / linhas * 100 + (Math.random() * 10 - 5)) + '%';
        img.style.transform = 'translate(-50%, -50%) rotate(' + (Math.random() * 16 - 8) + 'deg)';
        camada.appendChild(img);
      }
    }
    document.body.insertBefore(camada, document.body.firstChild);
  }

  // Mostra o nome, libera o "Próximo" e não dá ponto.
  // No modo de vidas, mostrar o nome custa uma vida (desistir, prenda ou tempo esgotado).
  function revelar(inicioFrase) {
    pulado = true;
    pararTimer();
    const c = baralho[indice];
    el.resposta.disabled = true;
    el.enviar.disabled = true;
    el.btnDica.hidden = true;
    el.prenda.hidden = true;
    el.desistir.hidden = true;
    if (comVidas) {
      vidas--;
      atualizarVidas();
      if (vidas <= 0) {
        fimDeVidas();
        return;
      }
    }
    el.retorno.textContent = inicioFrase + c.name + '. Sem ponto neste personagem.' + (comVidas ? ' Você perdeu uma vida!' : '');
    el.retorno.className = 'retorno' + (comVidas ? ' erro' : '');
    el.proximo.hidden = false;
    el.proximo.focus();
  }

  function tempoEsgotado() {
    pararTimer();
    el.resposta.disabled = true;
    el.enviar.disabled = true;
    el.btnDica.hidden = true;
    if (comPrendas) {
      el.retorno.textContent = 'Tempo esgotado! Pague uma prenda para avançar.';
      el.retorno.className = 'retorno erro';
    } else {
      revelar('Tempo esgotado! Era ');
    }
  }

  // Sem vidas: mostra o nome e encerra o jogo quando o jogador avançar
  function fimDeVidas() {
    fimPorVidas = true;
    pulado = true;
    pararTimer();
    const c = baralho[indice];
    el.retorno.textContent = 'Sem vidas! Era ' + c.name + '.';
    el.retorno.className = 'retorno erro';
    el.resposta.disabled = true;
    el.enviar.disabled = true;
    el.btnDica.hidden = true;
    el.prenda.hidden = true;
    el.desistir.hidden = true;
    el.proximo.textContent = 'Ver resultado';
    el.proximo.hidden = false;
    el.proximo.focus();
  }

  function tick() {
    tempoRestante--;
    atualizarRelogio();
    if (tempoRestante <= 0) {
      tempoEsgotado();
    }
  }

  function carregarPersonagem() {
    if (modo === 'prefixado') pararTimer();
    respondido = false;
    pulado = false;
    dicaUsada = false;

    const c = baralho[indice];
    el.imagem.src = c.img;
    el.imagem.alt = 'Personagem misterioso';
    el.progresso.textContent = 'Personagem ' + (indice + 1) + ' de ' + baralho.length;
    el.pontos.textContent = 'Pontos: ' + pontos;
    atualizarVidas();
    el.resposta.value = '';
    el.resposta.disabled = false;
    el.enviar.disabled = false;
    el.retorno.textContent = '';
    el.retorno.className = 'retorno';
    el.dica.textContent = '';
    el.dica.hidden = true;
    el.btnDica.hidden = false;
    el.btnDica.disabled = false;
    el.prendaTexto.textContent = '';
    el.proximo.hidden = true;
    el.prenda.hidden = !comPrendas;
    el.desistir.hidden = comPrendas;
    el.proximo.textContent = indice === baralho.length - 1 ? 'Ver resultado' : 'Próximo personagem';

    if (el.alternaTema.checked && indice > 0) setTema(!isFem());

    if (modo === 'prefixado') {
      tempoRestante = segundosMax;
      atualizarRelogio();
      intervalo = setInterval(tick, 1000);
    } else if (modo === 'corrido') {
      atualizarRelogio();
      if (!intervalo) intervalo = setInterval(atualizarRelogio, 500);
    } else {
      atualizarRelogio();
    }

    el.resposta.focus();
  }

  function iniciar() {
    modo = document.querySelector('input[name="modo"]:checked').value;
    comPrendas = document.querySelector('input[name="prendas"]:checked').value === 'sim';
    comVidas = document.querySelector('input[name="vidas"]:checked').value === 'sim';
    vidas = VIDAS_INICIAIS;
    fimPorVidas = false;
    jogador = el.nome.value.trim().slice(0, 20) || 'Jogador';
    salvo = false;
    el.punicao.hidden = true;
    el.punicao.textContent = '';
    segundosMax = parseInt(el.segundos.value, 10);
    baralho = embaralhar(baralhoDoModo(dificuldadeAtual()));
    indice = 0;
    pontos = 0;
    prendas = 0;
    inicioJogo = Date.now();
    pararTimer();
    mostrarTela(el.jogo);
    carregarPersonagem();
  }

  function responder(evento) {
    evento.preventDefault();
    if (respondido || pulado) return;

    const c = baralho[indice];
    const texto = norm(el.resposta.value);
    if (!texto) return;

    if (respostasAceitas(c).has(texto)) {
      respondido = true;
      pontos++;
      pararTimer();
      el.pontos.textContent = 'Pontos: ' + pontos;
      el.retorno.textContent = 'Isso mesmo! É ' + c.name + '. +1 ponto';
      el.retorno.className = 'retorno acerto';
      el.resposta.disabled = true;
      el.enviar.disabled = true;
      el.btnDica.hidden = true;
      el.prenda.hidden = true;
      el.desistir.hidden = true;
      el.proximo.hidden = false;
      el.proximo.focus();
    } else if (quaseLa(texto, c)) {
      // Quase acertou: não tira vida
      el.retorno.textContent = 'Quase lá! Confira a escrita.';
      el.retorno.className = 'retorno quase';
      el.resposta.select();
    } else if (comVidas) {
      vidas--;
      atualizarVidas();
      if (vidas <= 0) {
        fimDeVidas();
        return;
      }
      el.retorno.textContent = 'Não é esse. Você perdeu uma vida!';
      el.retorno.className = 'retorno erro';
      el.resposta.select();
    } else {
      el.retorno.textContent = 'Não é esse. Tente de novo!';
      el.retorno.className = 'retorno erro';
      el.resposta.select();
    }
  }

  // Uma dica por personagem. A dica não tira ponto.
  function pedirDica() {
    if (respondido || pulado || dicaUsada) return;
    dicaUsada = true;
    const c = baralho[indice];
    el.dica.textContent = 'Dica: ' + (DICAS_TEXTO[c.name] || 'este personagem ainda não tem dica.');
    el.dica.hidden = false;
    el.btnDica.disabled = true;
  }

  function pagarPrenda() {
    if (!comPrendas || respondido || pulado) return;
    const prenda = PRENDAS[Math.floor(Math.random() * PRENDAS.length)];
    prendas++;
    el.prendaTexto.textContent = 'Prenda: ' + prenda;
    revelar('Era ');
  }

  // Sem prendas, a saída é desistir (mostra o nome, sem ponto e sem prenda)
  function desistir() {
    if (respondido || pulado) return;
    revelar('Era ');
  }

  function proximoPersonagem() {
    indice++;
    if (fimPorVidas || indice >= baralho.length) {
      terminar();
    } else {
      carregarPersonagem();
    }
  }

  function terminar() {
    pararTimer();
    const tempo = Math.floor((Date.now() - inicioJogo) / 1000);
    // Com fim por vidas, "indice" é quantos personagens foram vistos
    const vistos = fimPorVidas ? indice : baralho.length;
    let texto = fimPorVidas ? 'Suas vidas acabaram. ' : '';
    texto += 'Você acertou ' + pontos + ' de ' + vistos + (vistos === 1 ? ' personagem' : ' personagens');
    if (comPrendas) texto += ' (' + prendas + ' prendas pagas)';
    texto += '.';
    if (modo === 'corrido') texto += ' Tempo total: ' + formatar(tempo) + '.';
    el.resumo.textContent = texto;
    const r = salvarResultado(vistos);
    el.placar.textContent = 'Salvo para ' + jogador + ': melhor pontuação ' + r.melhor + ' ponto(s), ' + r.partidas + ' partida(s) registrada(s).';

    el.tituloFim.textContent = fimPorVidas ? 'Game over!' : 'Fim de jogo!';
    el.derrotaCaixa.hidden = !fimPorVidas;
    el.punicao.hidden = !fimPorVidas;
    if (fimPorVidas) {
      // Tema feminino: gif da Ranma; tema masculino: imagem do Ranma
      el.derrotaImg.src = isFem() ? 'img/gameover-fem.gif' : 'img/gameover-masc.jpg';
      mostrarPunicao();
    }
    mostrarTela(el.fim);
  }

  // Player do Spotify: aceita link de playlist, álbum, faixa ou só o código da playlist
  function linkDoSpotify(texto) {
    const t = texto.trim();
    const m = t.match(SPOTIFY_LINK);
    if (m) return 'https://open.spotify.com/embed/' + m[1] + '/' + m[2];
    if (/^[A-Za-z0-9]{22}$/.test(t)) return 'https://open.spotify.com/embed/playlist/' + t;
    return null;
  }

  function mostrarSpotify(urlEmbed) {
    el.playerSpotify.src = urlEmbed;
    el.playerSpotify.hidden = false;
  }

  function carregarSpotify(texto) {
    const url = linkDoSpotify(texto);
    if (!url) {
      el.msgSpotify.textContent = 'Não reconheci esse link. Use o link de uma playlist do Spotify (botão Compartilhar, depois Copiar link).';
      return;
    }
    mostrarSpotify(url);
    el.msgSpotify.textContent = 'Player carregado. Se a música parar em um trecho, entre na sua conta dentro do player.';
    try {
      localStorage.setItem(SPOTIFY_CHAVE, url);
    } catch (e) {
      // Sem armazenamento no navegador: o player funciona, só não fica salvo
    }
  }

  // Eventos
  el.comecar.addEventListener('click', iniciar);
  el.form.addEventListener('submit', responder);
  el.btnDica.addEventListener('click', pedirDica);
  el.prenda.addEventListener('click', pagarPrenda);
  el.desistir.addEventListener('click', desistir);
  el.proximo.addEventListener('click', proximoPersonagem);
  el.reiniciar.addEventListener('click', voltarInicio);
  el.btnInicio.addEventListener('click', voltarInicio);
  el.btnLimpar.addEventListener('click', limparJogadores);
  el.btnSair.addEventListener('click', sair);
  el.tema.addEventListener('click', () => setTema(!isFem()));
  el.formSpotify.addEventListener('submit', evento => {
    evento.preventDefault();
    carregarSpotify(el.linkSpotify.value);
  });
  el.modoRadios.forEach(r =>
    r.addEventListener('change', () => {
      const modoAtual = document.querySelector('input[name="modo"]:checked').value;
      el.opcaoTempo.hidden = modoAtual !== 'prefixado';
    })
  );

  // Início
  function atualizarTotal() {
    el.infoTotal.textContent = baralhoDoModo(dificuldadeAtual()).length + ' personagens no jogo.';
  }
  document.querySelectorAll('input[name="dificuldade"]').forEach(r => r.addEventListener('change', atualizarTotal));
  atualizarTotal();
  setTema(false);
  sortearFundos();
  renderJogadores();
  // Em telas menores o player do Spotify começa recolhido (só a barra no canto), para não cobrir o jogo
  if (window.matchMedia('(max-width: 1399px)').matches) el.boxSpotify.open = false;
  // Começa sempre com a playlist padrão; se alguém colar outra, ela fica salva no navegador
  let urlInicial = SPOTIFY_PADRAO;
  try {
    urlInicial = localStorage.getItem(SPOTIFY_CHAVE) || SPOTIFY_PADRAO;
  } catch (e) {
    // Sem armazenamento: usa a playlist padrão
  }
  mostrarSpotify(urlInicial);
  // Navegadores não deixam tocar som sozinhos ao abrir a página: a música começa no primeiro clique ou tecla
  const tocarNoPrimeiroToque = () => {
    const src = el.playerSpotify.src;
    if (!src || src.indexOf('autoplay=1') !== -1) return;
    el.playerSpotify.src = src + (src.indexOf('?') === -1 ? '?' : '&') + 'autoplay=1';
  };
  document.addEventListener('pointerdown', tocarNoPrimeiroToque, { once: true });
  document.addEventListener('keydown', tocarNoPrimeiroToque, { once: true });
})();
