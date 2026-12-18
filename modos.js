// Modos de dificuldade do quiz.
// Fácil: só entram personagens que aparecem no remake de 2024, com a imagem do remake (lista abaixo).
// Médio: personagens do anime, do mangá e do remake (fica de fora quem só aparece em filme ou jogo).
// Difícil: tudo, incluindo filmes e jogos.
const MODOS = {
  // Personagem (nome igual ao de data.js) -> imagem do remake de 2024
  remake: {
    'Ranma Saotome': 'img/remake/001.webp',
    'Genma Saotome': 'img/remake/002.webp',
    'Ranma-chan': 'img/remake/004.webp',
    'Akane Tendo': 'img/remake/005.webp',
    'Soun Tendo': 'img/remake/006.webp',
    'Nabiki Tendo': 'img/remake/007.webp',
    'Kasumi Tendo': 'img/remake/008.webp',
    'Happosai': 'img/remake/010.webp',
    'Shampoo': 'img/remake/011.webp',
    'Cologne': 'img/remake/012.webp',
    'Mousse': 'img/remake/013.webp',
    'Tatewaki Kuno': 'img/remake/015.webp',
    'Kodachi Kuno': 'img/remake/016.webp',
    'Ryoga Hibiki': 'img/remake/019.webp',
    'Ukyo Kuonji': 'img/remake/020.webp',
    'Hikaru Gosunkugi': 'img/remake/023.webp',
    'Doctor Tofu Ono': 'img/remake/024.webp',
    'Jusenkyo Guide': 'img/remake/032.webp',
    'Mikado Sanzenin': 'img/remake/043.webp',
    'Azusa Shiratori': 'img/remake/049.webp',
    'Ichiro': 'img/remake/060.webp',
    'Shirokuro': 'img/remake/083.webp',
    // Imagem enviada pelo usuário (não é do remake)
    'Yoiko': 'img/117.png'
  },
  // Só aparecem em filme ou jogo: ficam fora do modo médio (entram só no difícil)
  soFilmeOuJogo: [
    'Toma', 'Wanton', 'Sarutoru', 'Torristan', 'Ebiten', 'Kirin', 'Lychee', 'Monlon', 'Wu', 'Arisa Nanjo'
  ]
};
