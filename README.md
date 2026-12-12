# Cardápio do Caribe Beach Bar

Cardápio digital de um restaurante de praia, feito para ser aberto pelo QR code da mesa. HTML, CSS e JavaScript puros: sem framework, sem backend, sem passo de build.

O conteúdo público vive em `site/`. Só essa pasta vai ao ar — as pastas de trabalho do Reversa ficam fora do deploy.

## Rodar localmente

O navegador bloqueia a leitura do JSON quando a página é aberta por `file://`. Sirva a pasta publicada:

```bash
python -m http.server 8080 --directory site
# ou
npx serve site
```

Depois abra `http://localhost:8080`.

## Testes

Os módulos puros e o contrato de rotas rodam em Node:

```bash
node --test testes/schema.test.mjs testes/cache.test.mjs testes/rotas.test.mjs testes/estrutura.test.mjs
```

- `schema.test.mjs` — validação do cardápio e formatação de preço
- `cache.test.mjs` — cópia local do cardápio, versão e validade
- `rotas.test.mjs` — sobe um servidor com raiz em `site/` e confere o contrato HTTP
- `estrutura.test.mjs` — referências resolvem, imagens existem, nenhuma pasta interna publicada

A pasta `site/assets/js` tem um `package.json` com `"type": "module"` apenas para o Node tratar esses arquivos como módulos. O navegador ignora esse arquivo.

## Publicar

1. Crie o repositório remoto e envie o projeto.
2. Na hospedagem, crie o site e conecte o repositório.
3. Confirme que a pasta publicada é `site` (já declarada no `netlify.toml`).
4. Publique a branch principal e confira o endereço público com HTTPS.
5. Repita a verificação de rotas no endereço público.

Só imprima o QR code depois de o endereço público estar definido e funcionando: o endereço fica congelado no papel.

## Guia de edição (para quem não mexe em código)

### Trocar um preço

1. Abra o arquivo `site/cardapio.json` no navegador do repositório.
2. Procure o prato pelo nome no campo `nome`.
3. Troque apenas o número do campo `preco` (use ponto, não vírgula: `32.90`).
4. Confirme o commit com uma frase curta, como "preço do bolinho".
5. Espere o deploy e abra a página no celular para conferir.

### Trocar a foto de um prato

1. Abra a pasta `site/imagens/pratos` no repositório.
2. Envie o arquivo novo com **o mesmo nome** do arquivo atual do prato.
3. Confirme o commit.
4. A página passa a mostrar a foto nova sem nenhuma edição no JSON.

Formato esperado das fotos: 800 px de largura, proporção 4:3, até 120 KB.

### Trocar o horário e o endereço

Os dois campos ficam no bloco `restaurante`, no topo do `site/cardapio.json`:

```json
"restaurante": {
  "nome": "Caribe Beach Bar",
  "horario": "Seg a Qui 12h–22h · Sex a Dom 12h–23h",
  "endereco": "Av. Beira-Mar, 1500 — Praia do Forte"
}
```

1. Abra o arquivo `site/cardapio.json`.
2. Troque o texto entre aspas de `horario` ou de `endereco`.
3. Confirme o commit e confira no celular.

O horário é **texto livre**, separado por `·` quando tem mais de uma faixa, e aparece exatamente como foi escrito. O sistema **não** calcula aberto ou fechado: quem edita é responsável por manter o horário atualizado, inclusive em feriado. O endereço é texto puro, sem link — não abre aplicativo de mapa.

Para deixar de exibir um dos dois, apague a linha inteira (com a vírgula). Para exibir de novo, escreva a linha de volta. Campo vazio é tratado como campo ausente, sem quebrar a página.

### Bebidas com dois preços (copo e jarra, com e sem álcool)

Alguns itens não têm `preco`, e sim uma lista `precos`, cada uma com `rotulo` e `valor`:

```json
{
  "id": "suco-de-acerola",
  "nome": "Suco de Acerola",
  "categoria": "bebidas",
  "precos": [
    { "rotulo": "Copo", "valor": 7 },
    { "rotulo": "Jarra", "valor": 15 }
  ]
}
```

Regras:

- Cada variante precisa de **rótulo escrito** ("Copo", "Jarra", "Sem álcool"). Sem rótulo, a variante é ignorada.
- O valor é número, com ponto decimal, sempre maior que zero.
- Um item pode ter `preco` **ou** `precos`, nunca os dois vazios. Se não houver nenhum preço válido, o item desaparece do cardápio — e o teste de estrutura acusa.
- Para acrescentar uma terceira opção, basta incluir outro objeto na lista.

### Texto de observação numa categoria

A observação que vale para a categoria inteira fica em `nota`, dentro da categoria:

```json
{ "id": "bebidas", "nome": "Bebidas", "ordem": 3, "nota": "Drinks com gin ficam R$ 5,00 mais caros." }
```

Ela aparece uma vez, abaixo do título da seção. Sem `nota`, nada é exibido.

### Item sem foto

O cardápio tem 17 ilustrações para 56 itens. Item sem `foto` continua aparecendo: no lugar da imagem, a página mostra um retângulo com o nome do prato. Para dar foto a um item, coloque o arquivo em `site/imagens/pratos/` e acrescente `"foto": "imagens/pratos/arquivo.svg"` — ou reaproveite uma ilustração já existente, apontando para o mesmo caminho.

### Se o cardápio não abrir

O JSON provavelmente ficou com erro de sintaxe (vírgula sobrando, aspas faltando). A página mostra o cardápio anterior com o aviso "Cardápio em atualização" e o console indica a linha do erro. Corrija o arquivo e confirme o commit novo.

## Estrutura

```
site/                 pasta publicada — só isto vai ao ar
  index.html          página única
  cardapio.json       dados do cardápio (fonte única de verdade)
  assets/css/         estilos
  assets/js/          schema (validação), format, cache, data, render, app
  imagens/banners/    ilustrações dos destaques
  imagens/pratos/     ilustrações dos pratos
testes/               testes dos módulos, das rotas e da estrutura
netlify.toml          pasta publicada e cabeçalhos de cache
.agents/ .reversa/    framework Reversa, fora do deploy
_reversa_sdd/         specs e conhecimento do projeto, fora do deploy
_reversa_forward/     artefatos das features, fora do deploy
```

## Proteção do que não é público

As pastas de trabalho do Reversa não são publicadas porque ficam fora de `site/`. A resposta 404 para esses caminhos vem da ausência de arquivo no deploy, não de uma regra de redirecionamento — por isso não há mais bloqueio por rota no `netlify.toml`. Se algum dia essas rotas responderem 200, a pasta publicada regrediu para a raiz do projeto.

## Pendência

O endereço público definido é `cardapio-caribe-beach-bar`. Falta criar o repositório remoto e conectar o site na hospedagem — decisão tomada em 2026-12-11, execução pendente. Até lá, deploy automático, HTTPS e reversão não podem ser verificados em produção.
