# Memória Memorizada — versão web

Projeto em HTML, CSS e JavaScript puro, com os recursos gráficos de `assets.zip` aplicados à interface.

## Como executar
1. Extraia a pasta `memoria_memorizada_web`.
2. Abra `index.html` no navegador (ou use a extensão Live Server no VS Code).
3. Clique em Jogar (cartas misturadas de todos os níveis) ou escolha uma etapa em Níveis (um tema só) e encontre os pares.

## Estrutura
- `index.html`: estrutura e telas.
- `css/style.css`: aparência, responsividade e componentes.
- `js/game.js`: navegação, embaralhamento, cartas, cronômetro, pausa, vitória e efeitos sonoros.
- `js/som.js`: gravações do embaralhar e da distribuição. `js/efeitos.js`: efeitos sonoros embutidos (base64); os mesmos arquivos WAV estão em `assets/sons/`.
- `assets/`: imagens fornecidas em `assets.zip`.
- `referencias/`: seis imagens de referência fornecidas em `jogar.zip`.

## Observações
- Os seis PNGs de `jogar.zip` são wireframes/rascunhos em tons de cinza, não imagens finais de interface. Foram mantidos em `referencias/` para consulta; a interface funcional usa os recursos visuais do pacote `assets.zip`.
- As faces das cartas usam símbolos tipográficos provisórios porque o pacote de recursos não contém uma coleção de ilustrações para os pares.
- O controle de **Efeitos** ajusta todos os sons (embaralhar, botões, cartas, par errado/certo e vitória). O controle de **Música** ajusta a trilha de fundo.
- O seletor de dificuldade altera o número de pares (8, 10 ou 12).

## Efeitos sonoros
| Evento | Som (biblioteca SoundWeaver) | Volume relativo |
|---|---|---|
| Clique em botões ("tihc") | `tap-ui-tick` | baixo |
| Virar carta ("huh") | `swipe` | um pouco baixo |
| Par errado ("an-anh") | `error-soft-thud` | médio |
| Par certo ("tuh-inhn!") | `coin-collect` | médio |
| Vitória ("Plim! Pi-rim!") | `success-celebrate` | um pouco alto |

Os arquivos são WAV reais, sem síntese em tempo de execução (biblioteca SoundWeaver, licença MIT). Os ganhos de cada som ficam em `sfxGain`, no `js/game.js`.
