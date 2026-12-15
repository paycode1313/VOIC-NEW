<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LayoutLanguageTest extends TestCase
{
    use RefreshDatabase;

    public function test_english_pages_get_an_english_menu(): void
    {
        // A guest on the English picker and setup.
        foreach ([route('exam.index', ['lang' => 'en']), route('exam.setup', ['wawancara', 'lang' => 'en'])] as $url) {
            $this->get($url)->assertOk()
                ->assertSee('<html lang="en">', false)
                ->assertSee('>Sign in</a>', false)->assertSee('>Sign up</a>', false)->assertSee('>Practice<', false)
                ->assertDontSee('>Masuk</a>', false)->assertDontSee('>Daftar</a>', false);
        }

        // The Indonesian pages keep the Indonesian menu.
        $this->get(route('exam.setup', 'wawancara'))->assertOk()
            ->assertSee('>Masuk</a>', false)->assertSee('>Latihan<', false)->assertDontSee('>Sign in</a>', false);

        // An account's menu too.
        $this->actingAs(User::factory()->create(['has_completed_onboarding' => true]))
            ->get(route('exam.index', ['lang' => 'en']))->assertOk()
            ->assertSee('History')->assertSee('Classes')->assertSee('Sign out')->assertSee('Guide');
    }
}
