@php
    $bsplAction = request()->route()?->getActionName();
    $bsplPageController = \BookStack\Entities\Controllers\PageController::class;
@endphp
@if (in_array($bsplAction, [$bsplPageController . '@edit', $bsplPageController . '@editDraft'], true) && \Permalinks\Config::load()['usePermalinksInEditor'])
    <script nonce="{{ $cspNonce ?? '' }}">
        (() => {
            const base = @json(url('/'), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
            {!! file_get_contents(\Permalinks\Permalinks::root() . '/assets/editor.js') !!}
        })();
    </script>
@endif
