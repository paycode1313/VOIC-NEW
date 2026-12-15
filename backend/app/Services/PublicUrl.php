<?php

namespace App\Services;

/**
 * The address other devices use to reach VOIC: the QR codes on reports and the booth screens.
 * VOIC_PUBLIC_URL (a LAN IP or tunnel) when set, then the Cloudflare quick tunnel started by
 * jalankan_voic.bat, otherwise the address of the current request.
 */
class PublicUrl
{
    public static function base(): string
    {
        return rtrim((string) (config('exam.public_url') ?: self::tunnel() ?: url('/')), '/');
    }

    public static function to(string $path): string
    {
        return self::base().'/'.ltrim($path, '/');
    }

    /**
     * The https://....trycloudflare.com address of the tunnel jalankan_voic.bat started in online mode.
     * A quick tunnel gets a new address every start, so it is read from cloudflared's log
     * (the script deletes the log before starting and after stopping, so a dead address is not kept).
     */
    public static function tunnel(): ?string
    {
        $log = (string) config('exam.tunnel_log');
        if ($log === '' || ! is_file($log)) {
            return null;
        }

        $text = (string) file_get_contents($log);
        if (! preg_match_all('#https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com#', $text, $matches, PREG_OFFSET_CAPTURE)) {
            return null;
        }
        [$address, $at] = end($matches[0]);

        // The tunnel stopped after announcing it (its window closed without the script's STOP step, which deletes the
        // log; seen 2026-12-14 with a log three days old): a QR to it would lead nowhere.
        return preg_match('/Initiating graceful shutdown|Tunnel server stopped|no more connections active and exiting/', substr($text, $at)) ? null : $address;
    }

    /**
     * False when the address only works on this laptop (localhost), so a phone scanning the QR gets nowhere.
     */
    public static function reachableFromPhone(): bool
    {
        $host = strtolower((string) parse_url(self::base(), PHP_URL_HOST));

        return ! in_array($host, ['localhost', '127.0.0.1', '::1', '[::1]', '0.0.0.0'], true)
            && ! str_ends_with($host, '.localhost');
    }
}
