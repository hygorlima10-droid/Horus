# Plano se a tela do desktop ainda tremer (registrado em 18/12)

Já corrigido: (1) 17/12 vigia de 15 s do `public/shim.js` redesenhava tudo; (2) 18/12 barra de rolagem do Windows (15 px) aparecia/sumia (`html{overflow-y:scroll}` só com mouse, em `cliente/index.fonte.html`; teste com barra real em `test/abas-fixas.test.mjs`).

Se o dono publicar e ainda tremer, fazer nesta ordem (pedir a ele: em qual aba e em que momento treme):
1. **Confirmar que a versão nova está no ar** (último deploy do Worker) e atualizar a página com Ctrl+F5.
2. **Instalar o "gravador de tremor"** (só diagnóstico, discreto): anota cada deslocamento de layout (`PerformanceObserver` de layout-shift), qual elemento mexeu, o último redesenho do app (aba, hora, motivo) e a largura da janela; guarda os últimos 50 eventos na memória. Botão em Configurações › Diagnóstico "Copiar relatório do tremor" (o dono cola no chat; sem dados de clientes: só nomes de elementos, horas e números).
3. **Ler o relatório e corrigir o ponto exato** (provável: um redesenho periódico, uma lista que muda de altura ou fonte/imagem que carrega tarde); reproduzir num teste.
4. **Manter o teste** de largura estável com barra real nas abas principais (Início, Agenda, Processos, Clientes, Minutas, Notas) e, se for o caso, retirar o gravador depois.
