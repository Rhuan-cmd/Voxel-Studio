# Voxel Studio

Editor de modelagem voxel para navegador, em português. Funciona localmente, sem instalação ou dependências externas.

## Abrir

Abra `index.html` no navegador. A cena inicial é um exemplo editável. Use **Nova cena** para começar do zero.

## Modelar

- **Adicionar (A)** coloca blocos. Escolha cubo, esfera ou pirâmide no painel de propriedades.
- Para formas maiores, ajuste X, Y e Z digitando os valores. Não há limite configurado de proporção. Clique na cena para fixar a prévia, arraste os puxadores coloridos e confirme com o botão ou Enter. Escape cancela.
- Use Shift+F para enquadrar a forma fixada ou a cena. Formas grandes mostram uma caixa de prévia e podem ser interrompidas durante a criação.
- Em zoom distante, a visão agrupa voxels para reduzir o custo de desenho. Aproxime o zoom para editar voxels individuais.
- O botão de cadeado mantém as proporções durante o ajuste das dimensões.
- **Remover (R)** e **Pintar (P)** funcionam com clique ou arraste.
- **Selecionar (S)** permite clicar em um voxel ou arrastar um retângulo. **Somente visíveis** seleciona as superfícies à frente e vem ativado. Desative para incluir voxels ocultos cujos centros estejam no retângulo. Shift adiciona à seleção, Ctrl ou Cmd retira. Delete remove a seleção.
- Em **Modo de seleção**, escolha **Camada inteira** ou **Camada por cor**. Defina o eixo X, Y ou Z e clique em um voxel. O primeiro modo seleciona todos os voxels na coordenada daquele eixo. O segundo seleciona apenas os da mesma cor nessa coordenada, inclusive os ocultos.
- Em **Posição da seleção**, altere X, Y e Z e clique em **Aplicar posição**. As coordenadas representam o canto mínimo da seleção. A movimentação é bloqueada se atingir voxels fora dela.
- Com uma seleção ativa, use **Rotacionar seleção** no painel de propriedades para girar ±90° em X, Y ou Z. O centro de rotação é ajustado à grade voxel. A rotação é bloqueada se atingir voxels fora da seleção e pode ser desfeita com Ctrl+Z.
- **Mover (M)** permite arrastar no plano horizontal ou usar os puxadores X, Y e Z.
- **Preencher (F)** tem dois modos. Em **Camada**, clique em uma face para extrudar a região plana conectada com a cor atual. Clique no chão dentro de uma borda fechada para preencher a área com uma camada. Em **Cor**, o clique recolore uma região conectada da mesma cor.
- **Linha (L)** cria uma linha de voxels entre dois pontos. Clique para marcar o início, mova o mouse para ver a prévia e clique novamente para finalizar. Escape cancela.
- Use o botão direito e arraste para orbitar, o botão do meio para deslocar a visão e a roda para zoom. Shift+F centraliza a cena.
- Os botões **X**, **Y** e **Z** no canto superior direito mostram o objeto alinhado ao eixo. Y mostra a vista de cima. Clique novamente no mesmo eixo para ver o lado oposto.
- Ctrl+Z desfaz e Ctrl+Y refaz alterações.
- Ctrl+C copia a seleção, Ctrl+X recorta e Ctrl+V inicia a colagem. Mova a prévia e clique para posicionar ou pressione Enter para confirmar. Escape cancela. A colagem exige espaço livre.
- Em **Simetria → Espelho**, escolha X, Y ou Z e a posição do plano. O plano aceita passos de 0,5 voxel. Adições, remoções, pintura, preenchimento e transformações são refletidos no eixo escolhido.

## Arquivos

**Salvar projeto** baixa um JSON editável, que pode ser reaberto com **Abrir**. **OBJ** exporta as faces externas do modelo com cores por vértice. A exibição dessas cores depende do programa usado para importar o OBJ.

**VOX** exporta os voxels no formato MagicaVoxel. Modelos maiores que 256 voxels por eixo são divididos em volumes posicionados por uma cena VOX. O formato usa até 255 cores por paleta, portanto cores adicionais são aproximadas na exportação. Alguns importadores VOX leem apenas o primeiro volume.

O editor usa blocos de armazenamento e cópia sob demanda para o histórico. O tamanho viável de uma cena continua dependendo da memória e do desempenho do navegador.

Os projetos são salvos por download. Salve uma cópia antes de fechar a página.
