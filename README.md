# 🚀 Zenith Striker — V2.1

**Zenith Striker** é um jogo de corrida infinita (*infinite runner*) com temática espacial e estética retrô, desenvolvido inteiramente em **JavaScript Vanilla**. O projeto demonstra a aplicação de lógica de programação avançada, manipulação de Canvas API e síntese de áudio em tempo real.

---

## 🛠️ Tecnologias Utilizadas
* **HTML5 & CSS3:** Layout responsivo para desktop, smartphones e tablets com CSS Grid e Flexbox, respeitando as áreas seguras do dispositivo.
* **JavaScript (ES6+):** Arquitetura baseada em Classes (POO) para gerenciamento de entidades.
* **Canvas API:** Renderização de alta performance (60 FPS), sistemas de partículas e detecção de colisão.
* **Web Audio API:** Uso de `AudioContext` para sintetizar efeitos sonoros (osciladores e ganhos) via código.
* **LocalStorage:** Identidade anônima, recordes locais, fila de partidas pendentes e preferências dos controles.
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
* **Pause & Mute:** Atalhos de teclado para pausar (`Enter`) e alternar música (`M`), além de botões na interface de combate.
* **Controles multitouch:** joystick analógico virtual e botão de tiro contínuo com Pointer Events independentes por dedo.
* **Simulação a 60 Hz:** o motor mantém passos fixos de física, movimento e disparo independentemente da taxa de atualização da tela. As dimensões lógicas do jogo continuam 580 × 650.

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

## 📱 Controles e layouts (V2.1)

- **Desktop:** WASD ou setas para mover; Espaço para atirar; Enter para pausar; M para alternar a música.
- **Smartphone:** menu responsivo vertical e controles abaixo do campo de combate.
- **Tablet em paisagem:** campo de combate central, controles nas laterais. Em retrato, os controles ficam abaixo.
- **Configurações:** direcional à esquerda (padrão) ou à direita; sensibilidade baixa, normal ou alta; tamanho pequeno, normal ou grande. As preferências são salvas localmente, com opção de restaurar o padrão. A sensibilidade ajusta o curso do joystick sem aumentar a velocidade máxima da nave.
- **Multitouch:** movimente a nave e mantenha o botão de disparo pressionado ao mesmo tempo. A velocidade da nave é limitada à mesma magnitude máxima do teclado.
- Ao perder o foco ou mudar de aplicativo, a partida pausa e os comandos são liberados. Voltar ao menu durante uma partida exige confirmação e abandona a pontuação atual.

O ranking e a identificação anônima da V2.0 continuam usando a mesma API e os mesmos dados locais. A V2.0 permanece preservada na branch [`archive/v2.0-universal-ranking`](https://github.com/flavioalvesfks/zenith-striker/tree/archive/v2.0-universal-ranking).

### Testes

Execute os testes de lógica (Node.js 18+; sem instalar dependências):

```bash
node --test tests/touch-controls.test.cjs
```

Os testes simulam os eventos de ponteiro, o agendador de frames, áudio, DOM, armazenamento e API. Eles não enviam resultados reais ao banco de dados.

Para verificar os controles e dimensões em aparelhos reais, sirva a pasta por HTTP (por exemplo, `python -m http.server 8000`) e abra o IP do computador no navegador do celular/tablet, na mesma rede Wi-Fi. Verifique movimento e disparo simultâneos, inversão dos controles, sensibilidade/tamanho e persistência das preferências, pausa/retorno, rotação, legibilidade do ranking e ajuste do canvas sem rolagem em combate.

