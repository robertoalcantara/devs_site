# DEVS Tecnologia · site institucional

Site estático da DEVS Tecnologia (**Tecnologia • Inovação • Performance**).

## Estrutura

```
index.html              página única (Empresa, Serviços, Produtos, Contato)
assets/css/style.css    estilos (tema branco, responsivo)
assets/js/background.js fundo animado "circuito" em canvas
assets/js/main.js       menu mobile, header e animações de entrada
assets/img/             logo, favicon e imagem de compartilhamento
docs/                   screenshots de preview
```

Sem build e sem dependências: HTML, CSS e JavaScript puros.

## Rodar localmente

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

## Publicação

Qualquer hospedagem estática serve (GitHub Pages, Netlify, Cloudflare Pages, Vercel).
No GitHub Pages: *Settings → Pages → Deploy from a branch → `main` / root*.

## Fundo animado

`assets/js/background.js` gera trilhas no estilo PCB e pulsos de luz que percorrem as trilhas.
É leve (camada estática pré-renderizada, no máximo 26 pulsos), pausa quando a aba fica oculta
e mostra uma versão estática quando o sistema pede `prefers-reduced-motion`.
Cores e densidade ficam no topo do arquivo (`INK`, `ACCENT`, `G`).
