@php
    $bsplAction = request()->route()?->getActionName();
    $bsplPageController = \BookStack\Entities\Controllers\PageController::class;
@endphp
@if (in_array($bsplAction, [$bsplPageController . '@edit', $bsplPageController . '@editDraft'], true))
    @php $bsplConfig = \Permalinks\Config::load(); @endphp
    @if ($bsplConfig['enableInlineLinkSearch'])
        <template id="bspl-inline-icons">
            <span data-bspl-icon="bookshelf" class="text-bookshelf" aria-hidden="true">@icon('bookshelf')</span>
            <span data-bspl-icon="book" class="text-book" aria-hidden="true">@icon('book')</span>
            <span data-bspl-icon="chapter" class="text-chapter" aria-hidden="true">@icon('chapter')</span>
            <span data-bspl-icon="page" class="text-page" aria-hidden="true">@icon('page')</span>
            <span data-bspl-icon="heading" aria-hidden="true">#</span>
        </template>
        <style nonce="{{ $cspNonce ?? '' }}">{!! file_get_contents(\Permalinks\Permalinks::root() . '/assets/inline-search.css') !!}</style>
    @endif
    @if ($bsplConfig['usePermalinksInEditor'] || $bsplConfig['enableInlineLinkSearch'])
        <script nonce="{{ $cspNonce ?? '' }}">
            (() => {
                const base = @json(url('/'), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
                const usePermalinksInEditor = @json($bsplConfig['usePermalinksInEditor']);
                {!! file_get_contents(\Permalinks\Permalinks::root() . '/assets/editor.js') !!}
                @if ($bsplConfig['enableInlineLinkSearch'])
                    const inlineMessages = @json(\Permalinks\Permalinks::messages(), JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
                    {!! file_get_contents(\Permalinks\Permalinks::root() . '/assets/inline-search.js') !!}
                @endif
            })();
        </script>
    @endif
@endif
