---
layout: post
title: "Laravel e Next.js escolheram Go. O que isso diz sobre a linguagem?"
subtitle: "Dois frameworks gigantes anunciaram suporte a Go no mesmo dia, e os motivos são bem menos glamourosos do que você imagina"
author: otavio_celestino
date: 2026-12-17 08:00:00 -0300
categories: [Go, Ecossistema]
tags: [go, golang, laravel, nextjs, net/http, frameworks, performance]
image: "/assets/img/posts/2026-12-17-go-laravel-nextjs-escolheram-go.png"
comments: true
lang: pt-BR
---

E aí, pessoal!

No dia 2 de dezembro de 2026, dois times que não têm nada a ver um com o outro anunciaram suporte a Go. O Taylor Otwell, criador do Laravel, lançou o beta do Laravel Go. E o time do Next.js publicou o Next.js 16.5 com `route.go` e `proxy.go` experimentais. Mesmo dia, mesma linguagem, dois ecossistemas que vêm de PHP e de JavaScript.

Passei um tempo tentando entender o que isso diz sobre o Go, e minha conclusão é que a resposta está menos nos benchmarks e mais na lista de motivos que cada time deu. Vamos por partes.

## O que o Laravel lançou

O Laravel Go é um framework full-stack escrito em Go puro. Não é uma ponte para PHP, não usa FFI nem WASM. Segundo o post de lançamento, ele é construído direto em cima do `net/http` e das goroutines, sem nenhum framework web de terceiros por baixo. Cada request roda na sua própria goroutine, e a aplicação inteira é um `http.Handler`.

A lista de recursos é a que quem conhece o Laravel espera: rotas, middleware, sessões, autenticação, models, filas, e-mail, workflows, helpers de teste, Inertia e um servidor de WebSocket compatível com o Reverb. As migrations são compiladas dentro do binário.

Sobre performance, o post fala em uma melhora de uma ordem de grandeza sobre o Laravel em PHP, mas não publica nenhum número. Ele também se compara ao Laravel Rust, que já existe: o Go cede um pouco de "mágica" e de velocidade máxima (por pouco, segundo o texto) em troca de velocidade real parecida, compilação mais rápida e menos espaço em disco.

O argumento para escolher Go é que ele é uma das linguagens de backend mais usadas, mas nunca teve um framework full-stack definitivo, com tudo incluído.

## O que o Next.js lançou

O Next.js 16.5 traz duas convenções experimentais no App Router: `route.go` e `proxy.go`. Para ligar:

```js
// next.config.js
module.exports = {
  experimental: { goRoutes: true },
}
```

Cada diretório de rota vira um pacote Go, com handlers no formato do `net/http`. O funcionamento é este:

- No `next dev`, cada rota é compilada separadamente com o toolchain Go local.
- No `next build`, todos os diretórios com `route.go` viram um único executável.
- No `next start`, esse executável roda como um processo só para todas as rotas Go.

Ou seja, não tem FFI nem WASM aqui também. É um processo separado, com HTTP no meio.

Existe ainda uma reescrita opcional do servidor do `next start` em Go, que se liga com `next start --experimental-new-server`. Nesse modo, o servidor Go fica com a porta pública e manda as rotas Go direto para o executável. A renderização React e as rotas TS/JS são encaminhadas para o Node, e essas requisições ganham um salto extra. O próprio post deixa claro que React, TypeScript e Node continuam sendo o núcleo do Next.js.

## Os números, e por que eu desconfio deles

O post do Next.js traz dois benchmarks, ambos descritos como iniciais:

- Uma carga de produção com 200 requisições, medindo CPU ativa acumulada: 23,4 segundos com `route.ts` contra 4,5 segundos com `route.go`. Dá 81% menos CPU.
- Um endpoint `route.go` passando pelo servidor Go do `next start`, comparado com passar pelo Node: de 5.956 para 25.818 req/s, p99 59% menor e 37% menos CPU por requisição.

São números bons, e eu não duvido que sejam reais. Mas o texto não diz qual hardware foi usado nem qual endpoint foi medido. Um handler escolhido para ser migrado é, quase por definição, um handler onde a troca compensa, então o 81% mede aquele handler e não o framework. E pelo que entendi, o segundo benchmark compara o caminho da requisição (Go na frente contra Node na frente), então parte do ganho vem de tirar o Node do caminho e não só de a linguagem ser outra.

No caso do Laravel Go, a desconfiança é mais simples: sem número publicado, "uma ordem de grandeza" é uma promessa, não uma medição.

## As restrições do route.go

Antes de pensar em migrar qualquer coisa, vale olhar o que o Next.js lista de limitações:

- Exige Go 1.24 ou mais novo no PATH para `next dev` e `next build`.
- Funciona só com Turbopack, sem suporte a Webpack.
- Rotas Go são sempre dinâmicas: sem ISR, sem `generateStaticParams`, sem `output: 'export'`.
- O build usa CGO desligado.
- `proxy.go` é só para o App Router e não combina com `proxy.ts` ou `proxy.js`.
- Tudo é experimental, e a Adapter API para runtimes nativos ainda não foi decidida.

Quem usa o modo `standalone` não precisa de Go no ambiente de execução, só no build.

## Por que Go

Esta é a parte que mais me interessou. O Next.js explica a escolha assim: a compilação incremental é rápida, o que mantém o `next dev` ágil; o `net/http` da biblioteca padrão é estável; e os binários estáticos combinam com o `next start` e com o `output: 'standalone'`. O Laravel, como vimos, fala da lacuna de um framework completo no ecossistema.

Repara que nenhum desses motivos é sobre a linguagem ser elegante ou expressiva. São todos sobre ela ser previsível. Build que não demora, biblioteca padrão que não muda debaixo do seu pé, um binário que você copia para o servidor e roda. É exatamente o que quem opera serviço quer, e parece ser também o que um framework quer de uma linguagem quando ela vira peça de infraestrutura.

O Laravel já tinha feito uma versão em Rust, e mesmo assim lançou outra em Go. Pelo texto, a diferença que pesou foi compilação mais rápida e menos disco, em troca de uma fatia pequena de velocidade máxima.

## O que muda para quem já escreve Go

Diretamente, pouca coisa. Mas tem um detalhe que eu achei bonito: nos dois casos, o ponto de encaixe é o `net/http`. A aplicação do Laravel Go é um `http.Handler`. As rotas do Next.js usam assinaturas de handler do `net/http`. O contrato mais antigo e mais estável da linguagem virou a interface entre ecossistemas diferentes.

Isso sugere que quem escreve handlers no padrão da biblioteca padrão está mais perto de rodar em lugares novos do que quem amarrou o código a uma abstração própria de framework. É mais uma razão para manter a camada de HTTP simples.

## Conclusão

Eu não migraria nada de produção por causa desses anúncios. Tudo está em beta ou é experimental, e os benchmarks ainda não dão para reproduzir. Mas testaria `route.go` num projeto lateral, só para ver como é o fluxo de desenvolvimento.

O que eu levo daqui é menos sobre velocidade e mais sobre reputação. Quando dois ecossistemas grandes procuram uma saída para performance e os dois escolhem Go, o argumento não é "é a linguagem mais rápida". É "é a que dá menos dor de cabeça".

E você, o que acha? Go como porta de saída de performance faz sentido para o seu caso? Conta nos comentários.

Abraços!

## Fontes

- [Introducing Laravel Go](https://laravel.com/blog/introducing-laravel-for-go)
- [Native languages in Next.js](https://nextjs.org/blog/native-languages-in-nextjs)
