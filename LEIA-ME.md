# Prof. Golen — Chat de Física Teórica (Paródia)

Chat em HTML/CSS/JS puro (pronto para **GitHub Pages**, sem servidor) que imita o estilo de escrita de um físico teórico bem-humorado e impaciente — o **Prof. Golen**.

## Como usar

1. **Localmente:** abra um servidor estático simples na pasta do projeto (necessário porque o site usa módulos ES):
   ```bash
   python3 -m http.server 8080
   ```
   Depois acesse `http://localhost:8080`.
2. **No GitHub Pages:** suba esta pasta (`index.html`, `style.css`, `js/` e depois `assets/personagem/`) para um repositório público e ative **Settings → Pages → Deploy from a branch**.

## Modos disponíveis

- **Modo Leve (padrão imediato):** responde na hora sem baixar nada — funciona em qualquer celular.
- **IA no Navegador (WebLLM):** carrega **Qwen 2.5 1.5B (~1 GB)** ou **Llama 3.2 1B (~0.7 GB)** direto no navegador via WebGPU. Fica salvo no cache depois da primeira visita.

## Como adicionar a arte final do personagem (próxima etapa)

Quando as imagens geradas por IA estiverem prontas (fundo transparente), basta colocá-las em `assets/personagem/` com estes nomes:
- `idle.png`
- `idle_piscando.png`
- `pensando.png`
- `falando_a.png`
- `falando_b.png`
- `irritado.png`
- `empolgado.png`

O site detecta automaticamente `assets/personagem/idle.png` e troca o boneco provisório pela arte final sem precisar alterar nenhum código.
