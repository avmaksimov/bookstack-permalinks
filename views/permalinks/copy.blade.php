@php
    $bsplUrl = \Permalinks\Permalinks::forBreadcrumbs($crumbs ?? [], request()->route()?->getActionName());
@endphp
@if ($bsplUrl !== null)
    @php
        $bsplMessages = \Permalinks\Permalinks::messages();
        $bsplConfig = \Permalinks\Config::load();
    @endphp
    <button type="button" class="bspl-copy text-link" hidden
            title="{{ $bsplMessages['copy'] }}" aria-label="{{ $bsplMessages['copy'] }}"
            data-bspl-url="{{ $bsplUrl }}"
            data-bspl-address-bar="{{ $bsplConfig['usePermalinksInAddressBar'] ? 'true' : 'false' }}"
            data-bspl-copied="{{ $bsplMessages['copied'] }}"
            data-bspl-failed="{{ $bsplMessages['failed'] }}">
        @icon('link')
    </button>
    <style nonce="{{ $cspNonce ?? '' }}">{!! file_get_contents(\Permalinks\Permalinks::root() . '/assets/permalinks.css') !!}</style>
    <script nonce="{{ $cspNonce ?? '' }}">
        (() => {
            {!! file_get_contents(\Permalinks\Permalinks::root() . '/assets/permalinks.js') !!}
        })();
    </script>
@endif
