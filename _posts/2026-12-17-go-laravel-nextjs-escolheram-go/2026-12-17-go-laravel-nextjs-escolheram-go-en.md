---
layout: post
title: "Laravel and Next.js picked Go. What does that say about the language?"
subtitle: "Two huge frameworks announced Go support on the same day, and the reasons are a lot less glamorous than you might expect"
author: otavio_celestino
date: 2026-12-17 08:00:00 -0300
categories: [Go, Ecosystem]
tags: [go, golang, laravel, nextjs, net/http, frameworks, performance]
image: "/assets/img/posts/2026-12-17-go-laravel-nextjs-escolheram-go.png"
comments: true
lang: en
original_post: "/go-laravel-nextjs-escolheram-go/"
---

Hey everyone!

On December 2, 2026, two teams with nothing to do with each other announced Go support. Taylor Otwell, creator of Laravel, shipped the beta of Laravel Go. And the Next.js team released Next.js 16.5 with experimental `route.go` and `proxy.go`. Same day, same language, two ecosystems that come from PHP and JavaScript.

I spent some time trying to work out what this says about Go, and my conclusion is that the answer is less in the benchmarks and more in the reasons each team gave. Let's go piece by piece.

## What Laravel shipped

Laravel Go is a full-stack framework written in pure Go. It is not a bridge to PHP, and it does not use FFI or WASM. According to the launch post, it is built directly on `net/http` and goroutines, with no third-party web framework underneath. Each request runs in its own goroutine, and the whole application is an `http.Handler`.

The feature list is what anyone who knows Laravel would expect: routing, middleware, sessions, authentication, models, queues, mail, workflows, testing helpers, Inertia, and a WebSocket server compatible with Reverb. Migrations are compiled into the binary.

On performance, the post claims an order-of-magnitude improvement over Laravel on PHP, but it publishes no numbers. It also compares itself to Laravel Rust, which already exists: Go gives up a little "magic" and a little top-end speed (barely, according to the text) in exchange for very similar real-world speed, faster compile times, and less disk space.

The case for picking Go is that it is one of the most widely used backend languages, yet it never had a definitive, batteries-included full-stack framework.

## What Next.js shipped

Next.js 16.5 adds two experimental conventions to the App Router: `route.go` and `proxy.go`. To turn it on:

```js
// next.config.js
module.exports = {
  experimental: { goRoutes: true },
}
```

Each route directory becomes a Go package, with handlers shaped like `net/http` handlers. Here is how it works:

- In `next dev`, each route is compiled separately with your local Go toolchain.
- In `next build`, all directories with a `route.go` are compiled into a single executable.
- In `next start`, that executable runs as one process for all Go routes.

So no FFI and no WASM here either. It is a separate process with HTTP in between.

There is also an opt-in rewrite of the `next start` server in Go, enabled with `next start --experimental-new-server`. In that mode the Go server owns the public port and sends Go routes straight to the executable. React rendering and TS/JS routes are forwarded to Node, and those requests pick up an extra hop. The post itself makes clear that React, TypeScript, and Node remain the core of Next.js.

## The numbers, and why I am skeptical of them

The Next.js post includes two benchmarks, both described as early:

- A production workload of 200 requests, measuring cumulative active CPU time: 23.4 seconds with `route.ts` versus 4.5 seconds with `route.go`. That is 81% less CPU.
- A `route.go` endpoint going through the Go-based `next start` server, compared with going through Node: from 5,956 to 25,818 req/s, p99 down 59%, and 37% less CPU per request.

These are good numbers, and I do not doubt they are real. But the text does not say which hardware was used or which endpoint was measured. A handler picked for migration is, almost by definition, one where the swap pays off, so the 81% measures that handler and not the framework. And as I read it, the second benchmark compares the request path (Go in front versus Node in front), so part of the gain comes from taking Node out of the path and not only from the handler language.

For Laravel Go the skepticism is simpler: with no published number, "an order of magnitude" is a promise, not a measurement.

## The limits of route.go

Before thinking about migrating anything, it is worth looking at the limitations Next.js lists:

- It needs Go 1.24 or newer on the PATH for `next dev` and `next build`.
- It only works with Turbopack, with no Webpack support.
- Go routes are always dynamic: no ISR, no `generateStaticParams`, no `output: 'export'`.
- The build runs with CGO disabled.
- `proxy.go` is App Router only and cannot be combined with `proxy.ts` or `proxy.js`.
- Everything is experimental, and the Adapter API for native runtimes has not been decided yet.

If you use `standalone` output, you do not need Go in the runtime environment, only at build time.

## Why Go

This is the part that interested me most. Next.js explains the choice like this: incremental compilation is fast, which keeps `next dev` snappy; the standard library's `net/http` is stable; and static binaries fit `next start` and `output: 'standalone'`. Laravel, as we saw, points at the gap of a complete framework in the ecosystem.

Notice that none of these reasons is about the language being elegant or expressive. They are all about it being predictable. A build that does not take long, a standard library that does not shift under your feet, a binary you copy to the server and run. That is exactly what people who operate services want, and it seems to be what a framework wants from a language too, once that language becomes infrastructure.

Laravel had already built a Rust version, and still shipped another in Go. From the text, what weighed in was faster compile times and less disk, in exchange for a small slice of top-end speed.

## What changes if you already write Go

Directly, not much. But there is one detail I found nice: in both cases the integration point is `net/http`. The Laravel Go application is an `http.Handler`. The Next.js routes use `net/http` handler signatures. The oldest and most stable contract in the language became the interface between different ecosystems.

That suggests that anyone writing handlers against the standard library is closer to running in these new places than anyone who tied their code to a framework's own abstraction. One more reason to keep your HTTP layer simple.

## Conclusion

I would not migrate anything in production because of these announcements. Everything is in beta or experimental, and the benchmarks cannot be reproduced yet. But I would try `route.go` in a side project, just to see what the development flow feels like.

What I take from this is less about speed and more about reputation. When two big ecosystems look for a performance escape hatch and both pick Go, the argument is not "it is the fastest language". It is "it is the one that gives you the fewest headaches".

What do you think? Does Go as a performance escape hatch make sense for your case? Tell me in the comments.

Cheers!

## Sources

- [Introducing Laravel Go](https://laravel.com/blog/introducing-laravel-for-go)
- [Native languages in Next.js](https://nextjs.org/blog/native-languages-in-nextjs)
