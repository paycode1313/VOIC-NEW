<?php

/*
|--------------------------------------------------------------------------
| VOIC Mock Exam Blueprints
|--------------------------------------------------------------------------
|
| Every practice mode follows the same three-part oral exam rhythm:
|   Part 1: short warm-up questions to settle the candidate in.
|   Part 2: a cue card long turn (prep time, then one uninterrupted talk).
|   Part 3: a deeper two-way discussion where the examiner probes.
|
| Each question is bilingual (id / en). "followups" is the maximum number
| of follow-up probes the examiner may ask before moving on.
|
*/

return [

    'prep_seconds' => 60,

    /*
    | The call (a coaching session): a free conversation with the examiner in its role, at most this many
    | minutes per call. The room shows the time left and hangs up by itself at 0:00 (the examiner starts
    | saying goodbye 90 seconds before), and the server closes the call on the first turn after it.
    */
    'coach_minutes' => (int) env('VOIC_COACH_MINUTES', 10),

    /*
    | Call minutes per person per day (per account, or per IP address for guests; 0 = no limit). The booth
    | laptop itself is not limited. When less than a full call is left, the next call is that much shorter.
    */
    'daily_call_minutes' => (int) env('VOIC_DAILY_CALL_MINUTES', 30),

    /*
    | Public base URL for QR codes (LAN IP or tunnel), because "localhost" cannot be
    | opened from a visitor's phone. Example: http://192.168.1.50:8000
    */
    'public_url' => env('VOIC_PUBLIC_URL'),

    /*
    | Log of the Cloudflare quick tunnel that jalankan_voic.bat starts in online mode: without
    | VOIC_PUBLIC_URL, the QR codes use the https://....trycloudflare.com address found in it.
    */
    'tunnel_log' => env('VOIC_TUNNEL_LOG', storage_path('logs/tunnel.log')),

    /*
    | Guest sessions and recorded answers are deleted after this many days (voic:prune).
    */
    'retention_days' => (int) env('VOIC_RETENTION_DAYS', 7),

    /*
    | PIN for the booth operator page (/booth). Leave empty to disable it.
    */
    'booth_pin' => env('VOIC_BOOTH_PIN'),

    /*
    | Ollama model for the examiner. Empty = the local "voic-coach" model (fully offline).
    | A cloud model such as "kimi-k3:cloud" runs on Ollama's servers (internet, `ollama signin`);
    | when it fails, the local model answers instead.
    */
    'ai_model' => env('VOIC_AI_MODEL'),

    /*
    | Prompt for a model running on this laptop (Ollama): "compact" (default) is about 600 tokens instead of
    | 2400, because a 3-4B model on a CPU reads the full prompt for tens of seconds, then forgets the start of
    | the conversation in its 4096-token context and loses the thread. "full" = the same prompt as the cloud.
    */
    'local_prompt' => env('VOIC_LOCAL_PROMPT', 'compact'),

    /*
    | Guided local examiner (default on). A 3B model on a CPU invents facts ("empat bulan uji coba, tiga ratus
    | foto" that the candidate never said) and ignores [LANJUT]. Guided: on a part change the local model only
    | reacts and VOIC asks the planned question itself; every sentence it writes is checked before it is spoken
    | (numbers the candidate never said, praise twice in a row, a question asked before) and a rejected question
    | is replaced by VOIC's own targeted probe. Cloud models are not affected. false = the model's raw reply.
    */
    'local_guided' => (bool) env('VOIC_LOCAL_GUIDED', true),

    /*
    | "offline" (default): everything runs on this laptop (private, no internet), speed depends on the hardware.
    | "online": for a laptop without a GPU at a booth with internet. A fast cloud model (GROQ_API_KEY or
    | OPENAI_API_KEY) answers first and the browser recognises speech, so the examiner replies in 1-2 seconds.
    | The local AI stays as the automatic fallback when the internet drops.
    */
    'speed_mode' => env('VOIC_SPEED_MODE', 'offline'),

    /*
    | Examiner voice. "edge": Microsoft's natural neural voices over the internet (see EDGE_VOICES in voice_engine.py),
    | Piper as the fallback. "piper": the local, offline voice (more robotic). Empty: "edge" in the
    | online speed mode, "piper" otherwise.
    */
    'tts_engine' => env('VOIC_TTS_ENGINE'),

    /*
    | The opening greeting and backchannels recorded with OmniVoice (App\Services\Exam\VoiceLines,
    | ai_service/make_voice_lines.py) play instead of the live voice for those exact sentences. Off = always live.
    | The folder holding audio/voice-lines/ is public/ unless set (tests point it elsewhere).
    */
    'voice_lines' => (bool) env('VOIC_VOICE_LINES', true),
    'voice_lines_root' => env('VOIC_VOICE_LINES_ROOT'),

    /*
    | Cloned voices (ElevenLabs voice IDs, needs ELEVENLABS_API_KEY), per examiner. Only use the voice of a
    | real person who agreed to it. When set, this voice speaks first; the voices above are the fallback.
    */
    'cloned_voices' => [
        'hrd' => env('VOIC_VOICE_INTERVIEW'),
        'dosen_penguji' => env('VOIC_VOICE_SIDANG'),
        'investor' => env('VOIC_VOICE_BISNIS'),
    ],

    /*
    | VoiceStudio voice profile ids per examiner (services.voicestudio); `php artisan voic:voicestudio` lists
    | them. Make them in the VoiceStudio app (Voice cloning, or Voice design: male, middle-aged, low pitch
    | for the thesis examiner; male, young for the investor; female, young for HR). Speaks before ElevenLabs.
    */
    'voicestudio_voices' => [
        'hrd' => env('VOIC_VOICESTUDIO_HRD'),
        'dosen_penguji' => env('VOIC_VOICESTUDIO_DOSEN'),
        'investor' => env('VOIC_VOICESTUDIO_INVESTOR'),
    ],

    /*
    | Teacher model for `php artisan voic:teacher-generate` (distillation data), and the
    | local model that plays the candidate in those simulated sessions.
    */
    'teacher_model' => env('VOIC_TEACHER_MODEL', 'kimi-k3:cloud'),
    'teacher_candidate_model' => env('VOIC_TEACHER_CANDIDATE_MODEL', 'qwen3:4b'),

    'long_turn_seconds' => 120,

    'modes' => [

        'wawancara' => [
            'role_type' => 'hrd',
            'icon' => 'briefcase',
            'accent' => 'amber',
            'title' => ['id' => 'Wawancara Kerja', 'en' => 'Job Interview'],
            'tagline' => [
                'id' => 'Video call santai sama HR recruiter: ngobrolin karier, pengalaman, dan posisi incaranmu sambil latihan ngomong.',
                'en' => 'A relaxed video call with an HR recruiter: chat about your career, experience and dream role while you practise speaking.',
            ],
            'examiner' => ['name' => 'HR Recruiter', 'role' => ['id' => 'HR Recruiter', 'en' => 'HR Recruiter'], 'title' => ['id' => 'Ngobrol dengan HR', 'en' => 'Chat with HR'], 'avatar' => 'images/avatars/hrd-portrait.webp',
                // Personality on the cards, matching how this examiner talks (ExaminerService::SPEAKING_STYLE).
                'catchphrase' => ['id' => 'Wah, seru banget! Ceritain dong.', 'en' => 'Oh wow, I love that. Tell me more!'],
                'traits' => ['id' => ['Ceria', 'Ekspresif', 'Hangat'], 'en' => ['Bubbly', 'Expressive', 'Warm']],
                // Face landmarks as fractions of the portrait, used by the live avatar (resources/js/avatar.js).
                // mouth is the middle of the line between the closed lips (not the upper lip) and smileLift how far that
                // line rises towards the corners; the mouth opens along it. Same values in the app: TalkingExaminerAvatar.js.
                'rig' => ['eyes' => [[0.4395, 0.3164], [0.5586, 0.3164]], 'eyeW' => 0.0508, 'eyeH' => 0.0254, 'mouth' => [0.5, 0.4291], 'mouthW' => 0.1133, 'chin' => 0.5078, 'smileLift' => 0.075]],
            'topic_label' => ['id' => 'Posisi yang dilamar', 'en' => 'Position you are applying for'],
            'topic_placeholder' => ['id' => 'Contoh: Frontend Developer di startup fintech', 'en' => 'e.g. Frontend Developer at a fintech startup'],
            // Picked with one tap in the setup wizard (nothing to type besides name and campus).
            'topics' => [
                ['id' => 'Frontend Developer', 'en' => 'Frontend Developer'],
                ['id' => 'Backend Developer', 'en' => 'Backend Developer'],
                ['id' => 'Quality Assurance', 'en' => 'Quality Assurance'],
                ['id' => 'Data Analyst', 'en' => 'Data Analyst'],
                ['id' => 'UI/UX Designer', 'en' => 'UI/UX Designer'],
                ['id' => 'Digital Marketing', 'en' => 'Digital Marketing'],
                ['id' => 'Admin & Keuangan', 'en' => 'Admin & Finance'],
                ['id' => 'Customer Service', 'en' => 'Customer Service'],
                ['id' => 'Management Trainee', 'en' => 'Management Trainee'],
                ['id' => 'Magang (internship)', 'en' => 'Internship'],
            ],
            'context_label' => ['id' => 'Ringkasan CV / pengalaman (opsional)', 'en' => 'CV summary / experience (optional)'],
            'coach' => [
                'title' => ['id' => 'Ngobrol dengan HR', 'en' => 'Chat with HR'],
                'opening' => [
                    'id' => 'Halo, aku HR yang bakal ngobrol sama kamu hari ini, santai aja ya. So, kamu lagi ngincer posisi apa nih, dan kenapa?',
                    'en' => "Hi, I'm the HR recruiter you'll be chatting with today, just relax. So, what kind of role are you going for, and why?",
                ],
                'skills' => [
                    'id' => 'memperkenalkan diri dengan menarik, menjawab dengan pola STAR (situasi, tugas, aksi, hasil), memilih kata yang profesional tapi tetap natural, mengurangi kata pengisi seperti eh dan ehm, serta menjawab pertanyaan sulit seperti kelemahan, alasan resign, dan gaji',
                    'en' => 'introducing yourself well, answering with STAR (situation, task, action, result), choosing professional but natural wording, cutting fillers, and handling hard questions such as weaknesses, leaving a job, and salary',
                ],
            ],
            'parts' => [
                1 => [
                    'title' => ['id' => 'Perkenalan', 'en' => 'Introduction'],
                    'subtitle' => ['id' => 'Pertanyaan singkat seputar diri dan motivasi', 'en' => 'Short questions about you and your motivation'],
                    'question_count' => 3,
                    'followups' => 1,
                    'questions' => [
                        ['id' => 'Boleh kenalan dulu? Ceritain dikit dong soal latar belakang pendidikan sama pengalamanmu.', 'en' => 'Could you start by introducing yourself and your background?'],
                        ['id' => 'Kok kamu tertarik ngelamar posisi :topic ini, ceritanya gimana?', 'en' => 'What made you interested in this :topic role?'],
                        ['id' => 'Kalau temen deketmu disuruh ngegambarin kamu dalam tiga kata, kira-kira dia bakal bilang apa?', 'en' => 'If a close friend described you in three words, what would they say?'],
                        ['id' => 'Sejauh ini kamu udah tahu apa aja soal perusahaan atau bidang yang kamu lamar?', 'en' => 'What do you know about the company or field you are applying to?'],
                        ['id' => 'Di luar kerjaan, kamu paling suka ngapain, dan dari situ kamu belajar apa?', 'en' => 'Outside work, what do you enjoy most and what has it taught you?'],
                        ['id' => 'Biasanya kamu jelasin kerjaan atau jurusanmu ke orang awam gimana sih?', 'en' => 'How do you usually explain your work or major to someone outside the field?'],
                        ['id' => 'Sekarang lagi belajar skill apa nih, dan kenapa itu?', 'en' => 'What is one skill you are learning right now, and why?'],
                        ['id' => 'Kamu paling produktif kalau lingkungan kerjanya kayak gimana?', 'en' => 'What kind of work environment makes you most productive?'],
                        ['id' => 'Siapa sih orang yang paling ngaruh ke cara kamu kerja?', 'en' => 'Who has influenced the way you work the most?'],
                        ['id' => 'Misal hari ini kamu keterima, bulan pertama pengen belajar apa dulu?', 'en' => 'If you were hired today, what would you want to learn in your first month?'],
                        ['id' => 'Menurutmu, kelebihan apa yang kamu punya tapi jarang dimiliki kandidat lain?', 'en' => 'What strength do you have that most candidates do not?'],
                        ['id' => 'Ada kekurangan yang lagi kamu perbaiki nggak?', 'en' => 'What weakness are you currently working on?'],
                    ],
                ],
                2 => [
                    'title' => ['id' => 'Cerita Pengalaman', 'en' => 'Experience Story'],
                    'subtitle' => ['id' => 'Satu menit persiapan, dua menit bercerita tanpa disela', 'en' => 'One minute to prepare, two minutes to talk'],
                    'followups' => 1,
                    'cue_cards' => [
                        [
                            'prompt' => ['id' => 'Ceritain dong, pernah ngadepin tantangan besar bareng tim kayak gimana.', 'en' => 'Describe a time you faced a big challenge in a team.'],
                            'points' => [
                                'id' => ['Situasinya seperti apa', 'Apa tanggung jawabmu', 'Langkah konkret yang kamu ambil', 'Hasilnya dan apa yang kamu pelajari'],
                                'en' => ['What the situation was', 'What your responsibility was', 'The concrete steps you took', 'The result and what you learned'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Ceritain pencapaian yang paling bikin kamu bangga.', 'en' => 'Describe the achievement you are most proud of.'],
                            'points' => [
                                'id' => ['Apa pencapaiannya', 'Kenapa itu sulit', 'Bagaimana kamu mencapainya', 'Dampaknya untuk orang lain atau tim'],
                                'en' => ['What the achievement was', 'Why it was difficult', 'How you achieved it', 'Its impact on others or the team'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Ceritain momen waktu kamu pernah bikin salah di kerjaan atau organisasi.', 'en' => 'Describe a time you made a mistake at work or in an organisation.'],
                            'points' => [
                                'id' => ['Kesalahannya apa', 'Bagaimana kamu menyadarinya', 'Cara kamu memperbaikinya', 'Apa yang kamu lakukan berbeda sekarang'],
                                'en' => ['What the mistake was', 'How you realised it', 'How you fixed it', 'What you do differently now'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Ceritain waktu kamu harus belajar hal baru dalam waktu singkat.', 'en' => 'Describe a time you had to learn something new very quickly.'],
                            'points' => [
                                'id' => ['Apa yang harus dipelajari', 'Kenapa waktunya singkat', 'Cara kamu belajar', 'Hasilnya'],
                                'en' => ['What you had to learn', 'Why time was short', 'How you learned it', 'The outcome'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Ceritain waktu kamu berhasil ngeyakinin orang lain buat ikut idemu.', 'en' => 'Describe a time you convinced others to follow your idea.'],
                            'points' => [
                                'id' => ['Idenya apa', 'Siapa yang perlu diyakinkan', 'Cara kamu meyakinkan', 'Apa yang terjadi kemudian'],
                                'en' => ['What the idea was', 'Who had to be convinced', 'How you persuaded them', 'What happened next'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Ceritain proyek atau kegiatan yang paling kamu nikmatin.', 'en' => 'Describe the project or activity you enjoyed the most.'],
                            'points' => [
                                'id' => ['Proyeknya apa', 'Peranmu', 'Bagian yang paling seru', 'Apa yang kamu bawa ke pekerjaan berikutnya'],
                                'en' => ['What the project was', 'Your role', 'The most exciting part', 'What you took away from it'],
                            ],
                        ],
                    ],
                ],
                3 => [
                    'title' => ['id' => 'Diskusi Mendalam', 'en' => 'Deep Discussion'],
                    'subtitle' => ['id' => 'Pertanyaan situasional dan cara berpikirmu', 'en' => 'Situational questions and how you think'],
                    'question_count' => 3,
                    'followups' => 2,
                    'questions' => [
                        ['id' => 'Kalau ada temen setim yang bagiannya telat terus, kamu bakal ngapain?', 'en' => 'If a teammate kept missing their deadlines, what would you do?'],
                        ['id' => 'Kalau ada tiga deadline penting di minggu yang sama, kamu ngatur prioritasnya gimana?', 'en' => 'How would you prioritise three important deadlines in the same week?'],
                        ['id' => 'Menurutmu, bedanya tim yang cuma kerja bareng sama tim yang beneran solid itu apa?', 'en' => 'What separates a group that works together from a truly strong team?'],
                        ['id' => 'Lima tahun lagi kamu pengen ada di posisi kayak gimana, dan peran ini bantu kamu ke sana gimana?', 'en' => 'Where do you want to be in five years, and how does this role help?'],
                        ['id' => 'Ekspektasi gajimu berapa, dan angka itu dapetnya dari mana?', 'en' => 'What is your salary expectation and how did you arrive at it?'],
                        ['id' => 'Kalau atasan ngritik kamu di depan tim, kamu bakal nanggepinnya gimana?', 'en' => 'How would you respond if your manager criticised you in front of the team?'],
                        ['id' => 'Kalau ada rekan kerja minta tolong tapi kamu harus nolak, caranya gimana biar hubungannya tetap baik?', 'en' => 'How would you say no to a colleague without damaging the relationship?'],
                        ['id' => 'Kalau target tim kelihatan mustahil, minggu pertama kamu bakal ngapain?', 'en' => 'If a team target looked impossible, what would you do in the first week?'],
                        ['id' => 'Menurutmu, kapan sih waktu yang pas buat pindah kerja?', 'en' => 'When do you think someone should change jobs?'],
                        ['id' => 'Kalau lagi dikejar waktu, gimana caranya kerjaanmu tetap bagus?', 'en' => 'How do you keep quality high when time is short?'],
                        ['id' => 'Kalau kamu nggak setuju sama keputusan atasan, biasanya kamu ngapain?', 'en' => 'What do you do when you disagree with your manager\'s decision?'],
                        ['id' => 'AI sekarang makin banyak dipakai di kantor. Menurutmu itu ngaruh ke peranmu nanti nggak?', 'en' => 'AI is used more and more at work. How do you see that affecting your role?'],
                    ],
                ],
            ],
            'keywords' => [
                'structure' => ['situasi', 'saat itu', 'waktu itu', 'tugas', 'tanggung jawab', 'tantangan', 'masalah', 'saya memutuskan', 'langkah', 'akhirnya', 'hasilnya', 'berhasil', 'dampak', 'belajar', 'pelajaran', 'situation', 'task', 'challenge', 'i decided', 'action', 'result', 'learned', 'impact'],
                'domain' => ['tim', 'kolaborasi', 'komunikasi', 'deadline', 'tenggat', 'proyek', 'klien', 'target', 'inisiatif', 'memimpin', 'koordinasi', 'prioritas', 'evaluasi', 'feedback', 'team', 'collaboration', 'project', 'client', 'deadline', 'lead', 'priority', 'stakeholder'],
            ],
        ],

        'sidang' => [
            'role_type' => 'dosen_penguji',
            'icon' => 'academic',
            'accent' => 'indigo',
            'title' => ['id' => 'Sidang Skripsi', 'en' => 'Thesis Defense'],
            'tagline' => [
                'id' => 'Video call santai sama dosen penguji: ngobrolin penelitianmu sebelum sidang, sambil latihan jelasin dengan tenang.',
                'en' => 'A relaxed video call with a thesis examiner: talk through your research before the defense while you practise explaining it calmly.',
            ],
            'examiner' => ['name' => 'Dosen Penguji', 'role' => ['id' => 'Dosen Penguji', 'en' => 'Thesis Examiner'], 'title' => ['id' => 'Ngobrol dengan Dosen Penguji', 'en' => 'Chat with a thesis examiner'], 'avatar' => 'images/avatars/dosen-portrait.webp',
                'catchphrase' => ['id' => 'Datanya. Datanya dulu yang saya tanya.', 'en' => 'The data. Show me the data first.'],
                'traits' => ['id' => ['Berwibawa', 'Tegas', 'Adil'], 'en' => ['Authoritative', 'Firm', 'Fair']],
                // Face landmarks as fractions of the portrait, used by the live avatar (resources/js/avatar.js).
                'rig' => ['eyes' => [[0.4268, 0.3457], [0.5713, 0.3457]], 'eyeW' => 0.0449, 'eyeH' => 0.0215, 'mouth' => [0.501, 0.5068], 'mouthW' => 0.1367, 'chin' => 0.6104, 'smileLift' => 0.005]],
            'topic_label' => ['id' => 'Judul skripsi', 'en' => 'Thesis title'],
            'topic_placeholder' => ['id' => 'Contoh: Deteksi cacat kain menggunakan YOLOv8', 'en' => 'e.g. Fabric defect detection using YOLOv8'],
            // Picked with one tap in the setup wizard (nothing to type besides name and campus).
            'topics' => [
                ['id' => 'Sistem informasi berbasis web', 'en' => 'Web-based information system'],
                ['id' => 'Machine learning / AI', 'en' => 'Machine learning / AI'],
                ['id' => 'Aplikasi mobile', 'en' => 'Mobile app'],
                ['id' => 'Jaringan & IoT', 'en' => 'Networking & IoT'],
                ['id' => 'Analisis sentimen / data mining', 'en' => 'Sentiment analysis / data mining'],
                ['id' => 'Manajemen & bisnis', 'en' => 'Management & business'],
                ['id' => 'Akuntansi & keuangan', 'en' => 'Accounting & finance'],
                ['id' => 'Pendidikan', 'en' => 'Education'],
                ['id' => 'Kesehatan & keperawatan', 'en' => 'Health & nursing'],
                ['id' => 'Psikologi', 'en' => 'Psychology'],
            ],
            'context_label' => ['id' => 'Abstrak (opsional, membuat pertanyaan lebih spesifik)', 'en' => 'Abstract (optional, makes questions more specific)'],
            'coach' => [
                'title' => ['id' => 'Ngobrol dengan Dosen Penguji', 'en' => 'Chat with a thesis examiner'],
                'opening' => [
                    'id' => 'Halo, saya dosen penguji yang bakal ngobrol sama kamu, santai aja, ini bukan sidang. Penelitianmu basically tentang apa, dan kenapa pilih topik itu?',
                    'en' => "Hi, I'm the thesis examiner you'll be chatting with, relax, this isn't the defense. So, what's your research about, and why that topic?",
                ],
                'skills' => [
                    'id' => 'menjelaskan latar belakang, rumusan masalah, dan metode secara runtut, memakai istilah ilmiah yang tepat tanpa bertele-tele, menjawab kritik penguji dengan tenang, serta mengakui keterbatasan penelitian dengan elegan',
                    'en' => 'explaining background, problem and method in order, using precise academic terms without rambling, answering criticism calmly, and acknowledging limitations gracefully',
                ],
            ],
            'parts' => [
                1 => [
                    'title' => ['id' => 'Pembukaan', 'en' => 'Opening'],
                    'subtitle' => ['id' => 'Latar belakang dan motivasi penelitian', 'en' => 'Background and motivation'],
                    'question_count' => 3,
                    'followups' => 1,
                    'questions' => [
                        ['id' => 'Silakan perkenalkan diri dulu, lalu sebutkan judul penelitian kamu.', 'en' => 'Please introduce yourself and state your thesis title.'],
                        ['id' => 'Kenapa kamu tertarik meneliti :topic?', 'en' => 'What drew you to research :topic?'],
                        ['id' => 'Coba jelaskan pakai bahasa sederhana, penelitian ini sebenarnya mau menyelesaikan masalah apa?', 'en' => 'In plain words, what problem does this research solve?'],
                        ['id' => 'Siapa yang paling diuntungkan kalau penelitian kamu berhasil?', 'en' => 'Who benefits most if your research succeeds?'],
                        ['id' => 'Celah penelitian ini kamu temukan dari mana?', 'en' => 'How did you find the research gap?'],
                        ['id' => 'Apa tujuan utama penelitian kamu dalam satu kalimat?', 'en' => 'What is the main objective of your research in one sentence?'],
                        ['id' => 'Kenapa topik ini penting diteliti sekarang?', 'en' => 'Why is this topic important to study now?'],
                        ['id' => 'Ruang lingkupnya kamu batasi sampai mana?', 'en' => 'What scope limits did you set?'],
                        ['id' => 'Penelitian sebelumnya yang paling memengaruhi kamu yang mana?', 'en' => 'Which previous study influenced you the most?'],
                        ['id' => 'Selama mengerjakan penelitian ini, kesulitan terbesarnya apa?', 'en' => 'What was the hardest part of doing this research?'],
                        ['id' => 'Kalau dijelaskan ke orang tua kamu, manfaat penelitian ini apa?', 'en' => 'If you explained it to your parents, what is the benefit of this research?'],
                    ],
                ],
                2 => [
                    'title' => ['id' => 'Presentasi Inti', 'en' => 'Core Presentation'],
                    'subtitle' => ['id' => 'Satu menit persiapan, dua menit memaparkan penelitian', 'en' => 'One minute to prepare, two minutes to present'],
                    'followups' => 1,
                    'cue_cards' => [
                        [
                            'prompt' => ['id' => 'Paparkan inti penelitian kamu di hadapan dewan penguji.', 'en' => 'Present the core of your research to the committee.'],
                            'points' => [
                                'id' => ['Rumusan masalah', 'Metode dan data yang digunakan', 'Hasil utama yang didapat', 'Kontribusi atau kebaruan penelitian'],
                                'en' => ['Problem statement', 'Method and data used', 'Main findings', 'Contribution or novelty'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Jelaskan alur metodologi penelitian kamu dari awal sampai akhir.', 'en' => 'Walk through your methodology from start to finish.'],
                            'points' => [
                                'id' => ['Desain atau pendekatan penelitian', 'Cara pengumpulan data', 'Teknik analisis atau pengujian', 'Cara kamu memvalidasi hasil'],
                                'en' => ['Research design or approach', 'How data was collected', 'Analysis or testing technique', 'How you validated the results'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Jelaskan hasil utama penelitian kamu dan maknanya.', 'en' => 'Explain your main results and what they mean.'],
                            'points' => [
                                'id' => ['Temuan utama', 'Angka atau bukti pendukung', 'Perbandingan dengan penelitian lain', 'Makna bagi bidang kamu'],
                                'en' => ['Main finding', 'Supporting numbers or evidence', 'Comparison with other studies', 'Meaning for your field'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Jelaskan kontribusi dan keterbatasan penelitian kamu.', 'en' => 'Explain the contribution and limitations of your research.'],
                            'points' => [
                                'id' => ['Kontribusi teoretis', 'Kontribusi praktis', 'Keterbatasan utama', 'Saran penelitian lanjutan'],
                                'en' => ['Theoretical contribution', 'Practical contribution', 'Main limitation', 'Future work'],
                            ],
                        ],
                    ],
                ],
                3 => [
                    'title' => ['id' => 'Tanya Jawab Penguji', 'en' => 'Examiner Q&A'],
                    'subtitle' => ['id' => 'Pengujian metodologi, validitas, dan keterbatasan', 'en' => 'Methodology, validity and limitations'],
                    'question_count' => 3,
                    'followups' => 2,
                    'questions' => [
                        ['id' => 'Kenapa kamu pilih metode itu, bukan alternatif lain?', 'en' => 'Why did you choose that method over the alternatives?'],
                        ['id' => 'Gimana kamu memastikan datanya cukup dan representatif?', 'en' => 'How do you know your data is sufficient and representative?'],
                        ['id' => 'Keterbatasan terbesar penelitian ini apa, dan pengaruhnya ke kesimpulan seperti apa?', 'en' => 'What is the biggest limitation, and how does it affect your conclusions?'],
                        ['id' => 'Bedanya penelitian kamu dengan penelitian sebelumnya apa?', 'en' => 'How does your work differ from previous studies?'],
                        ['id' => 'Kalau penelitian ini dilanjutkan, saran kamu untuk peneliti berikutnya apa?', 'en' => 'If this research continued, what would you advise the next researcher?'],
                        ['id' => 'Data yang hilang atau nggak lengkap kamu tangani bagaimana?', 'en' => 'How did you handle missing or incomplete data?'],
                        ['id' => 'Kalau peneliti lain mau mengulang penelitian ini, hasilnya bisa sama nggak, dan caranya gimana?', 'en' => 'Can other researchers replicate your results? How?'],
                        ['id' => 'Ada variabel yang mungkin memengaruhi hasil tapi nggak kamu kendalikan?', 'en' => 'Which variables might affect the results but were not controlled?'],
                        ['id' => 'Gimana kamu memastikan pengambilan datanya nggak bias?', 'en' => 'How did you make sure there was no bias in data collection?'],
                        ['id' => 'Seandainya hasilnya ternyata nggak signifikan, apa yang akan kamu simpulkan?', 'en' => 'If the results were not significant, what would you conclude?'],
                        ['id' => 'Temuan kamu ini dampak praktisnya buat industri atau masyarakat apa?', 'en' => 'What are the practical implications of your findings?'],
                        ['id' => 'Kalau boleh mengulang, bagian mana yang paling ingin kamu perbaiki?', 'en' => 'Which part would you improve most if you did it again?'],
                    ],
                ],
            ],
            'keywords' => [
                'structure' => ['rumusan masalah', 'tujuan', 'metode', 'metodologi', 'data', 'hasil', 'kesimpulan', 'kontribusi', 'kebaruan', 'novelty', 'problem statement', 'objective', 'method', 'results', 'conclusion', 'contribution'],
                'domain' => ['sampel', 'dataset', 'variabel', 'hipotesis', 'validasi', 'akurasi', 'presisi', 'uji', 'pengujian', 'literatur', 'penelitian sebelumnya', 'keterbatasan', 'signifikan', 'kuesioner', 'responden', 'algoritma', 'model', 'baseline', 'sample', 'variable', 'hypothesis', 'validation', 'accuracy', 'literature', 'limitation', 'significant'],
            ],
        ],

        'pitching' => [
            'role_type' => 'investor',
            'icon' => 'rocket',
            'accent' => 'violet',
            'title' => ['id' => 'Pitching Startup', 'en' => 'Startup Pitch'],
            'tagline' => [
                'id' => 'Video call santai sama investor: ngobrolin startup-mu, masalah yang kamu selesaikan, dan cuannya, sambil latihan pitching.',
                'en' => 'A relaxed video call with an investor: chat about your startup, the problem you solve and the money, while you practise your pitch.',
            ],
            'examiner' => ['name' => 'Investor', 'role' => ['id' => 'Investor', 'en' => 'Investor'], 'title' => ['id' => 'Ngobrol dengan Investor', 'en' => 'Chat with an investor'], 'avatar' => 'images/avatars/investor-portrait.webp',
                'catchphrase' => ['id' => 'Oke, oke. Tapi cuannya mana?', 'en' => 'Okay, okay. But where is the money?'],
                'traits' => ['id' => ['Energik', 'Blak-blakan', 'Gercep'], 'en' => ['Energetic', 'Blunt', 'Fast']],
                // Face landmarks as fractions of the portrait, used by the live avatar (resources/js/avatar.js).
                'rig' => ['eyes' => [[0.4463, 0.2979], [0.5537, 0.2979]], 'eyeW' => 0.0449, 'eyeH' => 0.0195, 'mouth' => [0.5, 0.4156], 'mouthW' => 0.1035, 'chin' => 0.4951, 'smileLift' => 0.025]],
            'topic_label' => ['id' => 'Nama dan bidang startup', 'en' => 'Startup name and sector'],
            'topic_placeholder' => ['id' => 'Contoh: KasirKu, aplikasi kasir untuk UMKM', 'en' => 'e.g. KasirKu, a POS app for small shops'],
            // Picked with one tap in the setup wizard (nothing to type besides name and campus).
            'topics' => [
                ['id' => 'Aplikasi kasir untuk UMKM', 'en' => 'POS app for small shops'],
                ['id' => 'Platform edukasi online', 'en' => 'Online learning platform'],
                ['id' => 'Marketplace hasil tani', 'en' => 'Farm produce marketplace'],
                ['id' => 'Aplikasi kesehatan', 'en' => 'Health app'],
                ['id' => 'Fintech pembayaran', 'en' => 'Payments fintech'],
                ['id' => 'Bisnis kuliner', 'en' => 'Food & beverage business'],
                ['id' => 'Jasa logistik & kurir', 'en' => 'Logistics & delivery'],
                ['id' => 'Aplikasi wisata lokal', 'en' => 'Local travel app'],
                ['id' => 'Fashion & thrifting', 'en' => 'Fashion & thrifting'],
                ['id' => 'Platform kos & properti', 'en' => 'Rental & property platform'],
            ],
            'context_label' => ['id' => 'Ringkasan pitch deck (opsional)', 'en' => 'Pitch deck summary (optional)'],
            'coach' => [
                'title' => ['id' => 'Ngobrol dengan Investor', 'en' => 'Chat with an investor'],
                'opening' => [
                    'id' => 'Halo, saya investor yang bakal ngobrol sama kamu, anggap aja kita lagi ngopi, no pressure. Jadi, startup kamu ngapain sih, dan masalah apa yang mau kamu beresin?',
                    'en' => "Hi, I'm the investor you'll be chatting with, think of it as a coffee, no pressure. So, what does your startup do, and what problem are you solving?",
                ],
                'skills' => [
                    'id' => 'membuka pitch dengan masalah yang kuat, menjelaskan solusi dengan bahasa sederhana, menyebut angka traksi dan unit economics, menjawab pertanyaan investor dengan lugas, serta menutup dengan permintaan pendanaan yang jelas',
                    'en' => 'opening with a strong problem, explaining the solution simply, quoting traction and unit economics, answering investor questions directly, and closing with a clear ask',
                ],
            ],
            'parts' => [
                1 => [
                    'title' => ['id' => 'Founder & Masalah', 'en' => 'Founder & Problem'],
                    'subtitle' => ['id' => 'Siapa kamu dan masalah apa yang kamu selesaikan', 'en' => 'Who you are and the problem you solve'],
                    'question_count' => 3,
                    'followups' => 1,
                    'questions' => [
                        ['id' => 'Kenalan dulu dong sama kamu dan timnya. Kenapa kalian orang yang pas buat bangun :topic?', 'en' => 'Introduce yourself and your team. Why are you the right people to build :topic?'],
                        ['id' => 'Masalah apa yang kamu selesaikan, dan seberapa sakit sih masalah itu buat pelanggan?', 'en' => 'What problem are you solving, and how painful is it for customers?'],
                        ['id' => 'Pelanggan pertama kamu siapa, dan sebelum ada produk kamu mereka ngatasin masalah ini gimana?', 'en' => 'Who is your first customer and how did they cope before your product?'],
                        ['id' => 'Kenapa harus sekarang, apa yang berubah sampai ini jadi waktu yang pas?', 'en' => 'Why now? What changed that makes this the right time?'],
                        ['id' => 'Awalnya kamu nemu masalah ini dari mana?', 'en' => 'How did you first discover this problem?'],
                        ['id' => 'Coba jelasin produk kamu dalam satu kalimat yang dimengerti anak SMA.', 'en' => 'What is your product in one sentence a high schooler would understand?'],
                        ['id' => 'Udah berapa lama tim kamu ngerjain ini, dan apa yang udah terbukti?', 'en' => 'How long has your team worked on this, and what has been proven?'],
                        ['id' => 'Yang paling sering ngeluhin masalah ini siapa?', 'en' => 'Who complains about this problem the most?'],
                        ['id' => 'Kenapa pelanggan belum nyelesain masalah ini sendiri?', 'en' => 'Why have customers not solved this themselves?'],
                        ['id' => 'Insight apa yang kamu punya tapi orang lain nggak punya?', 'en' => 'What unique insight do you have that others do not?'],
                        ['id' => 'Apa yang bikin kamu yakin ini bisnis, bukan sekadar fitur?', 'en' => 'What makes you sure this is a business and not just a feature?'],
                    ],
                ],
                2 => [
                    'title' => ['id' => 'Elevator Pitch', 'en' => 'Elevator Pitch'],
                    'subtitle' => ['id' => 'Satu menit persiapan, dua menit pitching tanpa disela', 'en' => 'One minute to prepare, two minutes to pitch'],
                    'followups' => 1,
                    'cue_cards' => [
                        [
                            'prompt' => ['id' => 'Sampaikan pitch startup kamu seolah sedang demo day.', 'en' => 'Deliver your pitch as if it were demo day.'],
                            'points' => [
                                'id' => ['Masalah dan target pasar', 'Solusi dan keunggulan produk', 'Model bisnis dan traksi', 'Berapa dana yang dicari dan untuk apa'],
                                'en' => ['Problem and target market', 'Solution and edge', 'Business model and traction', 'How much you are raising and why'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Yakinkan saya bahwa startup kamu bisa tumbuh besar.', 'en' => 'Convince me your startup can grow big.'],
                            'points' => [
                                'id' => ['Ukuran pasar yang realistis', 'Strategi akuisisi pelanggan', 'Apa yang membuat kompetitor sulit meniru', 'Target 12 bulan ke depan'],
                                'en' => ['Realistic market size', 'Customer acquisition strategy', 'What makes you hard to copy', 'Goals for the next 12 months'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Ceritain perjalanan startup kamu sejauh ini.', 'en' => 'Tell me the story of your startup so far.'],
                            'points' => [
                                'id' => ['Awal mula ide', 'Validasi pertama', 'Titik balik terbesar', 'Apa yang terjadi berikutnya'],
                                'en' => ['How the idea started', 'First validation', 'Biggest turning point', 'What comes next'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Jelaskan bagaimana startup kamu menghasilkan uang.', 'en' => 'Explain how your startup makes money.'],
                            'points' => [
                                'id' => ['Siapa yang membayar', 'Berapa dan seberapa sering', 'Biaya terbesar', 'Kapan mencapai titik impas'],
                                'en' => ['Who pays', 'How much and how often', 'Biggest costs', 'When you break even'],
                            ],
                        ],
                        [
                            'prompt' => ['id' => 'Jelaskan kenapa tim kamu yang akan menang di pasar ini.', 'en' => 'Explain why your team will win this market.'],
                            'points' => [
                                'id' => ['Latar belakang tim', 'Keunggulan tidak adil (unfair advantage)', 'Bukti eksekusi sejauh ini', 'Apa yang akan kamu lakukan dengan pendanaan'],
                                'en' => ['Team background', 'Unfair advantage', 'Execution so far', 'What you will do with funding'],
                            ],
                        ],
                    ],
                ],
                3 => [
                    'title' => ['id' => 'Due Diligence', 'en' => 'Due Diligence'],
                    'subtitle' => ['id' => 'Angka, kompetisi, dan risiko bisnis', 'en' => 'Numbers, competition and risk'],
                    'question_count' => 3,
                    'followups' => 2,
                    'questions' => [
                        ['id' => 'Biaya dapetin satu pelanggan berapa, dan pelanggan itu ngasilin berapa buat kamu?', 'en' => 'What does it cost to acquire a customer, and what are they worth to you?'],
                        ['id' => 'Kompetitor terdekat kamu siapa, dan kenapa pelanggan milih kamu?', 'en' => 'Who is your closest competitor and why do customers choose you?'],
                        ['id' => 'Kalau besok perusahaan besar ngeluarin fitur yang sama, bisnis kamu gimana?', 'en' => 'If a big company launched the same feature tomorrow, what happens to you?'],
                        ['id' => 'Risiko terbesar yang bisa bikin startup ini gagal apa?', 'en' => 'What is the biggest risk that could kill this startup?'],
                        ['id' => 'Kalau saya investasi hari ini, dalam 12 bulan kamu mau nyampe milestone apa?', 'en' => 'If I invest today, what milestones will you hit in 12 months?'],
                        ['id' => 'Harganya kamu tentuin gimana, dan pelanggan udah mau bayar belum?', 'en' => 'How did you set your price, and are customers already paying?'],
                        ['id' => 'Runway kamu sekarang berapa bulan?', 'en' => 'How much runway do you have right now?'],
                        ['id' => 'Kalau tiga bulan pertumbuhannya mandek, apa yang bakal kamu ubah?', 'en' => 'If growth stalled for three months, what would you change?'],
                        ['id' => 'Orang yang paling kamu butuhin berikutnya di tim siapa, dan kenapa?', 'en' => 'Who is the next team member you need most, and why?'],
                        ['id' => 'Kepuasan pelanggan kamu ukur pakai apa?', 'en' => 'How do you measure customer satisfaction?'],
                        ['id' => 'Ada regulasi yang bisa ngeganjel bisnis kamu?', 'en' => 'Which regulations could slow your business down?'],
                        ['id' => 'Kenapa kamu butuh investor, kok nggak tumbuh dari pendapatan sendiri aja?', 'en' => 'Why do you need investors instead of growing from revenue?'],
                    ],
                ],
            ],
            'keywords' => [
                'structure' => ['masalah', 'solusi', 'pasar', 'pelanggan', 'model bisnis', 'traksi', 'tim', 'pendanaan', 'problem', 'solution', 'market', 'customer', 'business model', 'traction', 'funding', 'raise'],
                'domain' => ['revenue', 'pendapatan', 'margin', 'cac', 'ltv', 'retensi', 'churn', 'kompetitor', 'diferensiasi', 'skala', 'pengguna aktif', 'mrr', 'arr', 'valuasi', 'unit economics', 'payback', 'pilot', 'b2b', 'b2c', 'subscription', 'langganan', 'retention', 'competitor', 'growth', 'users'],
            ],
        ],
    ],

    /*
    | Literal Tailwind classes per accent (kept literal so the JIT compiler sees them).
    */
    'accents' => [
        'amber' => ['soft' => 'bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300', 'solid' => 'bg-amber-500', 'text' => 'text-amber-600 dark:text-amber-300', 'border' => 'hover:border-amber-400/70'],
        'indigo' => ['soft' => 'bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300', 'solid' => 'bg-indigo-500', 'text' => 'text-indigo-600 dark:text-indigo-300', 'border' => 'hover:border-indigo-400/70'],
        'violet' => ['soft' => 'bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300', 'solid' => 'bg-violet-500', 'text' => 'text-violet-600 dark:text-violet-300', 'border' => 'hover:border-violet-400/70'],
    ],

    /*
    | Filler words that hurt fluency. Matched as whole words.
    */
    'fillers' => ['eh', 'ehm', 'em', 'emm', 'hmm', 'hm', 'anu', 'um', 'umm', 'uh', 'uhm', 'er', 'erm', 'apa ya', 'gimana ya', 'apa namanya', 'like', 'you know'],

    /*
    | Discourse markers that signal a well-organised answer.
    */
    'connectors' => ['karena', 'sehingga', 'oleh karena itu', 'maka', 'pertama', 'kedua', 'ketiga', 'selain itu', 'namun', 'tetapi', 'contohnya', 'misalnya', 'akhirnya', 'kesimpulannya', 'intinya', 'dengan demikian', 'di sisi lain', 'sebagai contoh', 'because', 'therefore', 'so', 'first', 'second', 'however', 'for example', 'for instance', 'finally', 'in short', 'on the other hand'],
];
