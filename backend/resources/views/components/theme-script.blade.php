{{--
    Light or dark theme, decided before the first paint so the page never flashes the wrong colours.
    Follows the device (prefers-color-scheme) until the visitor taps the theme button; that choice is kept in
    localStorage "voic_theme" ("light" / "dark"). window.voicToggleTheme() is the button's action.
--}}
<script>
    (function () {
        var root = document.documentElement;
        var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
        function saved() {
            try { return localStorage.getItem('voic_theme'); } catch (e) { return null; }
        }
        function apply(dark) {
            root.classList.toggle('dark', dark);
            root.style.colorScheme = dark ? 'dark' : 'light';
            var meta = document.querySelector('meta[name="theme-color"]');
            if (meta) meta.setAttribute('content', dark ? '#0c0d10' : '#f6f6f3');
        }
        var choice = saved();
        apply(choice === 'dark' || (choice !== 'light' && !!(media && media.matches)));
        if (media && media.addEventListener) {
            media.addEventListener('change', function (event) {
                if (!saved()) apply(event.matches);
            });
        }
        window.voicToggleTheme = function () {
            var dark = !root.classList.contains('dark');
            apply(dark);
            try { localStorage.setItem('voic_theme', dark ? 'dark' : 'light'); } catch (e) {}
        };
    })();
</script>
