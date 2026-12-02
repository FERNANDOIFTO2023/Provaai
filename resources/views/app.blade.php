{{--
Views / shell da aplicação
Entrega metadados, proteção CSRF e o ponto de montagem do React. Os arquivos compilados são resolvidos pela integração Laravel/Vite.
--}}<!DOCTYPE html>
<html lang="pt-BR">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="description" content="Turmas e provas individuais para aplicar em sala de aula.">
    <title>{{ isset($errorStatus) ? $errorStatus.' · '.($errorStatus === 403 ? 'Acesso restrito' : 'Página não encontrada').' | Provaai' : 'Provaai · Provas personalizadas' }}</title>
    <link rel="icon" href="/favicon.svg">
    @viteReactRefresh
    @vite('resources/js/app.tsx')
</head>
<body class="antialiased">
    <div id="app" @isset($errorStatus) data-error-status="{{ $errorStatus }}" @endisset>
        @isset($errorStatus)
        <main class="http-error-page" data-status="{{ $errorStatus }}">
            <div class="http-error-content">
                <p class="http-error-label">{{ $errorStatus }}</p>
                <h1>{{ $errorStatus === 403 ? 'Esse acesso está restrito.' : 'Ops, essa página não está aqui.' }}</h1>
                <p class="http-error-description">{{ $errorStatus === 403 ? 'Este endereço está protegido e não pode ser acessado.' : 'O endereço pode ter mudado ou a página não está mais disponível.' }}</p>
                <a class="http-error-home" href="/">Voltar ao início</a>
            </div>
        </main>
        @else
        {{-- Mesmo estado inicial de ScreenLoader enquanto o navegador carrega o React. --}}
        <div class="motion-root" data-motion="off">
            <div class="screen-loader" data-active="true" aria-hidden="false">
                <div class="loader-character" aria-hidden="true">
                    <img src="/bloub/static/bloub-sonolento.svg" width="152" height="152" alt="">
                    <span class="loader-shadow"></span>
                </div>
                <span class="loader-label" role="status">Carregando sua Provaai…</span>
            </div>
        </div>
        @endisset
    </div>
    @empty($errorStatus)
        <noscript><style>#app { display: none }</style>Ative o JavaScript para usar o Provaai.</noscript>
    @endempty
</body>
</html>
