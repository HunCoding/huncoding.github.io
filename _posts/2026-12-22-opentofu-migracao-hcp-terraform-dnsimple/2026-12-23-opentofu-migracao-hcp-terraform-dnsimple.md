---
layout: post
title: "Migraram 3.000 recursos pro OpenTofu em dias. O que quebrou, o que sumiu, o que melhorou"
subtitle: "O caso da DNSimple mostra quanto custa de verdade sair do HCP Terraform, e o que a mudança devolve"
author: otavio_celestino
date: 2026-12-23 08:00:00 -0300
categories: [Terraform, DevOps, OpenTofu]
tags: [opentofu, terraform, hcp-terraform, iac, devops, migracao, state, s3, kms]
comments: true
scenes: opentofu-dnsimple
image: "/assets/img/posts/2026-12-23-opentofu-migracao-hcp-terraform.png"
lang: pt-BR
---

E aí, pessoal!

Em 18 de dezembro, a DNSimple publicou "Migrating from HCP Terraform to OpenTofu: What We Learned". Em vez de falar de licença e recurso novo, o texto conta o que quebrou, o que deu certo e o que a equipe perdeu no caminho.

Estou lendo o relato deles, não a infraestrutura deles. É um caso só, mas a lista de problemas é útil pra quem pensa em fazer o mesmo.

## O state ficou do outro lado

De 9 a 15 de dezembro, a HashiCorp suspendeu o HCP Terraform enquanto investigava um acesso não autorizado. Os serviços da DNSimple continuaram no ar, mas eles não conseguiam mudar a infraestrutura nem tirar o state de lá.

Eles já vinham considerando o OpenTofu. Sem previsão clara de volta, decidiram não esperar.

## 1.724 imports

Sem o state antigo, o OpenTofu acha que nada existe e tenta criar tudo de novo. A saída é apontar cada recurso para o objeto real com um bloco `import`, e só o repo de DNS precisou de 1.724, gerados por um script a partir do plan contra state vazio e da API da DNSimple.

Mesmo assim o primeiro plan não veio limpo, porque o código e a API escreviam alguns valores de jeitos diferentes:

<figure class="scene" data-scene="config-diff">
  <figcaption>Valores fictícios, com os três tipos de diferença que o relato cita.</figcaption>
</figure>

O state antigo absorvia essas diferenças sem ninguém perceber. A regra é corrigir a configuração, não a infraestrutura.

Também apareceram um registro editado à mão durante a suspensão e tokens com escopo curto, que viraram rodadas de 403 porque antes os applies usavam as credenciais do HCP.

## O mesmo repo, com e sem state

Quando o acesso voltou, o resto migrou com o state de verdade. O repo da organização no GitHub mostra a diferença. Alterne entre os dois:

<figure class="scene" data-scene="state-toggle">
  <figcaption>Repo da organização no GitHub: o que a reconstrução exigiria e o que o state real devolveu.</figcaption>
</figure>

No caminho com state há um passo fácil de esquecer: `tofu state replace-provider`, que troca `registry.terraform.io` por `registry.opentofu.org`. Se o seu state ainda está acessível, comece por aqui.

## O PR que ia apagar tudo

Depois de uma das migrações, um PR antigo planejou destruir o bucket de state, a chave KMS e a identidade do runner. Rode o plan:

<figure class="scene" data-scene="branch-destroy">
  <figcaption>Ilustração com nomes simplificados.</figcaption>
</figure>

A branch foi criada antes de esses recursos entrarem no código, então para ela eles tinham sido removidos. Depois de uma migração, faça rebase de todo PR aberto, rode o plan de novo e pare em qualquer `destroy` que você não esperava.

## O que quebrou de específico

Algumas coisas só faziam sentido no Terraform: o bloco `cloud`, `required_version >= 1.16`, lock files apontando para o registry antigo e `output` com tipo, que o OpenTofu rejeita.

Teve surpresa fora do código também. O repositório de um provider no GitHub ficou inacessível e o `tofu init` falhou para todas as versões dele. E variáveis sensíveis do HCP não podem ser lidas de volta, então os segredos foram recuperados nos sistemas que os consomem.

## O conforto que sumiu

No fluxo antigo, cada PR recebia um comentário com o plan e o merge aplicava sozinho. Hoje quem abre o PR roda o plan e cola o link, e alguém precisa rodar o apply depois do merge.

Isso depende de alguém lembrar, e eles já foram surpreendidos por isso: uma mudança mergeada que ninguém aplicou apareceu no plan de uma das migrações. A DNSimple quer reconstruir as duas coisas e colocou isso no topo da lista do que falta.

## A casa nova

O state agora mora num bucket S3 deles, com uma chave por repo, lock nativo (sem DynamoDB) e criptografia no cliente com `enforced = true`.

O runner tem permissão mínima: lê e escreve o state, usa a chave KMS e só consegue apagar arquivos de lock. No GitHub Actions ficaram só formato, validação e lint, sem credencial nenhuma.

## Minha leitura

O que mais me chamou atenção é o que eles perderam. Plan no PR e apply no merge são exatamente o que ferramenta hospedada vende: conforto de fluxo. Quem migra precisa colocar o custo de reconstruir isso na conta.

O segundo ponto vale para qualquer SaaS no caminho crítico. Se o seu state só existe no fornecedor, você não tem backup, tem uma dependência.

Eu seria cuidadoso com uma coisa: é uma experiência só, escrita logo depois, sem custo em dinheiro nem duração total.

## Antes de migrar

- Guarde uma cópia do state sob seu controle. É a primeira lição da lista deles, e `terraform state pull` é um jeito de começar.
- Saiba onde cada segredo mora.
- Revise o escopo dos tokens.
- Confira de onde vêm os binários dos providers.
- Descarte runs na fila e trave os workspaces.
- Faça rebase e novo plan em todo PR aberto.

E você, onde está o seu state hoje?

Abraços!

## Fontes

- [Migrating from HCP Terraform to OpenTofu: What We Learned](https://blog.dnsimple.com/2026/12/hcp-terraform-to-opentofu-migration/), DNSimple, 18/12/2026
