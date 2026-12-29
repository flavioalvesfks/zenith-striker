# 🚀 Zenith Striker

**Zenith Striker** é um jogo de corrida infinita (*infinite runner*) com temática espacial e estética retrô, desenvolvido inteiramente em **JavaScript Vanilla**. O projeto demonstra a aplicação de lógica de programação avançada, manipulação de Canvas API e síntese de áudio em tempo real.

---

## 🛠️ Tecnologias Utilizadas
* **HTML5 & CSS3:** Interface responsiva com CSS Grid, Flexbox e animações `@keyframes`.
* **JavaScript (ES6+):** Arquitetura baseada em Classes (POO) para gerenciamento de entidades.
* **Canvas API:** Renderização de alta performance (60 FPS), sistemas de partículas e detecção de colisão.
* **Web Audio API:** Uso de `AudioContext` para sintetizar efeitos sonoros (osciladores e ganhos) via código.
* **LocalStorage:** Identidade anônima, recordes locais e fila de partidas pendentes.
* **Supabase:** Banco de dados PostgreSQL e Edge Function para o Ranking Universal.

---

## 🌟 Diferenciais Técnicos

### 🔊 Síntese de Áudio via Código
Diferente de jogos que dependem apenas de arquivos `.mp3`, o Zenith Striker utiliza a **Web Audio API** para gerar bips de alerta e efeitos de tiro. Isso reduz o tempo de carregamento e permite controle granular sobre frequências e volumes dinamicamente.

### ⚡ Engine de Partículas e Feedback
O jogo conta com um sistema de partículas para o rastro dos motores e explosões, além de um efeito de **Screen Shake** (trepidação de tela) ao sofrer dano, aumentando a imersão do jogador.

### ⏱️ Dificuldade Progressiva
A dificuldade é calculada em tempo real (`gameSpeed`), aumentando a velocidade dos inimigos e obstáculos de forma assintótica, garantindo que o jogo sempre apresente um desafio ao jogador.

---

## 🎮 Funcionalidades
* **Power-ups:** Escudo de energia, Tiro Triplo, Vida Extra e Câmera Lenta (*Slower*).
* **Sistema de Recordes:** Ranking Universal com os 10 melhores jogadores: um melhor resultado por piloto, ordenado por abates, distância e data do recorde. Nickname de até 12 caracteres, sem cadastro.
* **Interface HUD:** Painel de status estilizado com ícones de fitas cassete e naves de vida.
* **Pause & Mute:** Atalhos de teclado para pausar (`Enter`) e alternar música (`M`).

---

## 🚀 Como Executar o Projeto

O jogo é executado no navegador, sem instalação. O Ranking Universal utiliza uma API hospedada no Supabase.

1. Clone o repositório:

   ```bash
   git clone https://github.com/flavioalvesfks/zenith-striker.git
   ```

2. Abra o arquivo `index.html` no navegador ou utilize uma extensão como Live Server.


## 🌍 Ranking Universal (V2)

Jogue em [Zenith Striker](https://flavioalvesfks.github.io/zenith-striker/).

- A identificação anônima fica armazenada no navegador. Limpar os dados do site ou trocar de navegador cria uma nova identidade.
- Recordes antigos da V1 não são enviados ao ranking universal. Quando a conexão falha, partidas novas são guardadas localmente e tentam sincronizar mais tarde.
- O frontend usa somente uma chave publicável; o acesso ao banco é intermediado por uma Edge Function.
- As pontuações são declaradas pelo cliente e verificadas por limites básicos. Não há proteção completa contra trapaças.
- A versão V1 permanece preservada na branch [`archive/v1-local-ranking`](https://github.com/flavioalvesfks/zenith-striker/tree/archive/v1-local-ranking).
