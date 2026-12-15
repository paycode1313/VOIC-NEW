<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if (request()->header('x-forwarded-proto') === 'https' || (isset($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https')) {
            URL::forceScheme('https');
        }

        $this->callLimits();
    }

    /**
     * Rate limits for the call: throttle:voic-40 is 40 a minute for one caller on one route.
     *
     * The plain throttle:40,1 counts per IP address for guests and per account otherwise,
     * on one counter shared by every throttled route. At the booth every phone on the venue
     * Wi-Fi reaches the tunnel from the same public IP, so visitors used up each other's
     * turns (HTTP 429 under ten callers), and a call's audio fetches counted against its
     * answers. Here the counter is per route and per caller (the account, else the browser
     * session), and one IP address gets twenty callers' worth before it is stopped.
     */
    private function callLimits(): void
    {
        foreach ([10, 20, 30, 40, 60, 240] as $perMinute) {
            RateLimiter::for("voic-{$perMinute}", function (Request $request) use ($perMinute) {
                $route = $request->route()?->getName() ?? $request->path();
                $caller = $request->user()?->getAuthIdentifier()
                    ?? ($request->hasSession() ? 'guest:'.$request->session()->getId() : 'ip:'.$request->ip());

                return [
                    Limit::perMinute($perMinute)->by("{$route}|{$caller}"),
                    Limit::perMinute($perMinute * 20)->by("{$route}|ip|{$request->ip()}"),
                ];
            });
        }
    }
}
