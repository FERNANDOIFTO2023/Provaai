<?php

/*
 * Serviços / geração e revisão por IA
 * Monta o contexto pedagógico, chama o provedor e valida a resposta antes de persistir. A
 * conferência de conteúdo e a verificação matemática mantêm a prova como rascunho para revisão
 * humana.
 */


namespace App\Services;

use App\Models\Exam;
use App\Models\ExamTemplate;
use App\Models\ClassRoom;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use RuntimeException;

class AiService
{
    private ?AiGenerationProgress $progress = null;

    private function geminiOnly(): bool
    {
        return config('provaai.provider') === 'gemini' && (bool) config('provaai.gemini_only');
    }
    /** Informa disponibilidade de configuração; não testa a validade das chaves no provedor. */
    public function configured(): bool
    {
        if ($this->geminiOnly()) return (bool) config('provaai.gemini_key');
        return config('provaai.provider') === 'mistral' ? (bool) config('provaai.mistral_key') : (bool) (config('provaai.gemini_key') || config('provaai.groq_key') || OllamaExamService::configured());
    }

    /** Gera somente rascunho vazio sob bloqueio; valida estrutura, repetição e aderência antes de salvar. */
    public function generate(string $userId, string $examId, ?\Closure $reportStage = null, string $session = 'manual'): Exam
    {
        $started = hrtime(true);
        $lock = Cache::lock('generate:'.$examId, 150);
        if (! $lock->get()) {
            throw new RuntimeException('Esta geração já está em andamento.');
        }
        $keepProgress = false;
        $this->progress = null;
        try {
            $exam = Exam::ownedBy($userId)->findOrFail($examId);
            if (count($exam->content['questions'] ?? [])) {
                return $exam;
            }
            $this->progress = new AiGenerationProgress('exam-progress:'.hash('sha256', json_encode([
                $userId, $examId, $session.':diversity-v1'.($this->geminiOnly() ? ':gemini-only-v1' : ''), $exam->updated_at, $exam->content, $exam->profile_snapshot, $exam->source_snapshot,
            ])));
            app(AssessmentScope::class)->validate($exam->subject, $exam->topics, $exam->source_snapshot);
            if (! $this->configured()) {
                throw new RuntimeException('Configure a chave de IA no servidor.');
            }
            $objective = $exam->content['objectiveCount'] ?? intdiv($exam->question_count, 2);
            if (! is_int($objective) || $objective < 0 || $objective > $exam->question_count) {
                throw new RuntimeException('Distribuição inválida.');
            }
            $reference = '';
            if ($exam->template_id) {
                $t = ExamTemplate::ownedBy($userId)->findOrFail($exam->template_id);
                if ($t->processing_status !== 'ready') {
                    throw new RuntimeException('Processe o modelo antes de gerar.');
                }
                if (! preg_match('/\.pdf$/i', $t->filename)) {
                    $reference = 'Orientações do professor: '.$t->reference_text."\nAtividade de referência: ".$t->extracted_text;
                }
            }
            $previous = Exam::ownedBy($userId)->where('class_id', $exam->class_id)->where('subject', $exam->subject)->where('topics', $exam->topics)->where('id', '!=', $examId)
                ->orderBy('created_at')->pluck('content');
            $exclude = [];
            foreach ($previous as $p) {
                foreach ($p['questions'] ?? [] as $q) {
                    $exclude[] = $q['statement'];
                }
            }
            // A série contextualiza o currículo; o nível do perfil representa somente o apoio pedagógico.
            $grade = ClassRoom::ownedBy($userId)->findOrFail($exam->class_id)->grade;
            // Envia somente os campos pedagógicos do perfil; nome e código do aluno ficam fora deste contexto.
            $context = ['purpose' => $exam->purpose === 'recovery' ? 'Prova individual' : 'Prova coletiva', 'title' => $exam->title, 'subject' => $exam->subject, 'topics' => $exam->topics,
                'education_level' => $grade,
                'count' => $exam->question_count, 'distribution' => ['objective' => $objective, 'essay' => $exam->question_count - $objective],
                'profile' => array_intersect_key($exam->profile_snapshot, array_flip(['difficulties', 'criteria', 'level'])),
                'reference' => mb_substr($reference, 0, 60000), 'exclude' => array_slice($exclude, -100),
                'variation_key' => substr(hash('sha256', $examId), 0, 12)];
            // Gemini mantém até cem exemplos; provedores com janela menor compactam no envio.
            $provider = config('provaai.provider') === 'mistral' ? 'mistral' : (config('provaai.gemini_key') ? 'gemini' : (config('provaai.groq_key') ? 'groq' : 'ollama'));
            $canRecover = $this->geminiOnly() || ($provider === 'gemini' && (bool) config('provaai.groq_key')) || OllamaExamService::configured();
            $preferred = $this->progress->get('provider');
            if (!$this->geminiOnly() && (($preferred === 'groq' && config('provaai.groq_key')) || ($preferred === 'ollama' && OllamaExamService::configured()))) $provider = $preferred;
            // Compartilha o prazo entre geração, correções e revisão; reserva tempo para salvar e conferir matemática.
            $ask = function (string $stage, array $input, ?int $limit = null) use (&$provider, $userId, $started): array {
                $remaining = $this->remainingBudget($started);
                if ($remaining < 1) throw new AiDeferred(1, 'continuing');
                return $this->ask($provider, $stage, $input, $userId, min($limit ?? $remaining, $remaining));
            };
            $sources = $exam->source_snapshot;
            $research = null;
            if ($sources) {
                if (empty($sources['materials'])) throw new RuntimeException('Os materiais desta prova estão indisponíveis. Prepare uma nova prova.');
                $context['sources'] = $sources;
                if (!empty($sources['allow_external'])) {
                    $research = app(ExternalResearch::class)->find($userId, $exam->class_id, $exam->subject, $exam->topics);
                    $context['external_research'] = $research['text'];
                } else {
                    // Modelo de diagramação não pode introduzir matéria fora dos anexos no modo restrito.
                    $context['reference'] = '';
                }
            }
            $recoveryContext = $this->progress->get('regeneration_context');
            $regenerated = is_array($recoveryContext);
            if ($regenerated) $context = $recoveryContext;
            $reviewRetried = false;
            while (true) {
                try {
                    $reportStage?->__invoke('generating');
                    $raw = $ask('generation', $context);
                    $contract = app(GeneratedExamContent::class);
                    $distributionRepaired = false;
                    // Recupera uma resposta com total/tipos incorretos antes da validação final.
                    // Regera a prova inteira para não perder assuntos ao simplesmente cortar o excedente.
                    // O prazo curto e uma única recuperação evitam multiplicar chamadas em lotes grandes.
                    if (!$regenerated && !$contract->matchesDistribution($raw, $exam->question_count, $objective)
                        && (hrtime(true) - $started) / 1e9 < 20) {
                        $distributionRepaired = true;
                        $repair = $context;
                        $repair['generation_feedback'] = 'A resposta anterior não respeitou a quantidade ou os tipos. Gere novamente UMA única prova completa, com exatamente '
                            .$exam->question_count.' questões no total: '.$objective.' objetivas e '.($exam->question_count - $objective)
                            .' discursivas. As duas quantidades somam o total; não gere uma prova por tipo. Preserve todos os conteúdos e regras do pedido.';
                        $raw = $ask('generation', $repair, 20);
                    }
                    $repeated = $contract->repeatedOptionPositions($raw);
                    // Uma única recuperação curta substitui somente as questões defeituosas desta geração.
                    // Não inventa alternativas ou respostas, nem aproveita questões de outra prova.
                    // Se o pedido inicial já demorou, preserva o limite da fila e deixa a validação explicar a falha.
                    if (!$regenerated && !$distributionRepaired && $repeated && (hrtime(true) - $started) / 1e9 < 20) {
                        $repair = $context;
                        $repair['count'] = count($repeated);
                        $repair['distribution'] = ['objective' => count($repeated), 'essay' => 0];
                        $repair['exclude'] = array_values(array_unique([...$context['exclude'],
                            ...array_filter(array_column($raw['questions'], 'statement'), 'is_string')]));
                        $repair['generation_feedback'] = 'Substitua questões que vieram com alternativas repetidas. Crie questões novas com quatro alternativas distintas, apenas uma correta e answerIndex válido. Não repita os enunciados de exclude.';
                        $replacement = $contract->prepare($ask('generation', $repair, 12));
                        app(ExamValidator::class)->validate($replacement, count($repeated), count($repeated));
                        foreach ($repeated as $index => $position) {
                            // A substituição não deve redistribuir a pontuação das demais questões.
                            $replacement['questions'][$index]['points'] = $raw['questions'][$position]['points'] ?? null;
                            $raw['questions'][$position] = $replacement['questions'][$index];
                        }
                    }
                    $content = $contract->prepare($raw);
                    $instructions = trim($exam->content['instructions'] ?? '');
                    if ($instructions !== '' && $instructions !== 'Leia com atenção.') {
                        $content['instructions'] = $instructions;
                    }
                    $validator = app(ExamValidator::class);
                    $validator->validate($content, $exam->question_count, $objective);
                    $diversity = app(QuestionDiversity::class);
                    $positions = $diversity->repeatedPositions($content['questions'], $exclude);
                    $duplicates = array_map(fn ($i) => $content['questions'][$i]['statement'], $positions);
                    if ($duplicates && (!$regenerated || $this->geminiOnly()) && $provider === 'gemini') {
                        $choices = count(array_filter($positions, fn ($i) => $content['questions'][$i]['type'] === 'objective'));
                        $repair = $context;
                        $repair['count'] = count($positions);
                        $repair['distribution'] = ['objective' => $choices, 'essay' => count($positions) - $choices];
                        $repair['exclude'] = array_values(array_unique([...$context['exclude'], ...array_column($content['questions'], 'statement')]));
                        $repair['repeated_statements'] = $duplicates;
                        $repair['generation_feedback'] = 'Substitua SOMENTE os enunciados repetidos ou muito similares listados, com exatamente '.$repair['count'].' questões novas. Preserve assuntos, fontes e tipos. Mude a tarefa, a representação ou o raciocínio exigido, adaptando o apoio ao perfil. Trocar apenas números, nomes ou sinônimos não basta. Não devolva a prova inteira.';
                        $replacement = $contract->prepare($ask('generation', $repair));
                        $validator->validate($replacement, count($positions), $choices);
                        // Agrupa por tipo para manter a distribuição e os pesos nas posições originais.
                        $byType = ['objective' => [], 'essay' => []];
                        foreach ($replacement['questions'] as $q) $byType[$q['type']][] = $q;
                        foreach ($positions as $position) {
                            $original = $content['questions'][$position];
                            $q = array_shift($byType[$original['type']]);
                            $q['points'] = $original['points'];
                            $content['questions'][$position] = $q;
                        }
                        $validator->validate($content, $exam->question_count, $objective);
                        $duplicates = array_map(fn ($i) => $content['questions'][$i]['statement'], $diversity->repeatedPositions($content['questions'], $exclude));
                    }
                    if ($duplicates) {
                        // A recuperação precisa saber quais enunciados foram repetidos, inclusive fora da amostra.
                        $context['repeated_statements'] = $duplicates;
                        $validator->fail('Foram detectadas questões repetidas ou muito similares em outra prova.');
                    }
                    $reportStage?->__invoke('reviewing');
                    // A segunda chamada confere matéria e tópicos. Ela não aprova a prova para download.
                    $reviewContext = ['subject' => $exam->subject, 'topics' => $exam->topics, 'education_level' => $grade,
                        'instructions' => $content['instructions'], 'questions' => $content['questions'],
                        'check_diversity' => true, 'diversity_reference' => $diversity->references($content['questions'], $exclude)];
                    // O perfil é evidência para detectar desvio, nunca uma segunda fonte de conteúdo.
                    $auditProfile = trim($context['profile']['difficulties'] ?? '') !== '' || trim($context['profile']['criteria'] ?? '') !== '' || trim($context['profile']['level'] ?? '') !== '';
                    if ($auditProfile) $reviewContext['adaptation_profile'] = $context['profile'];
                    if ($sources) $reviewContext['sources'] = $sources;
                    if ($research) $reviewContext['external_research'] = $research['text'];
                    $review = $ask('review', $reviewContext);
                    $reviewContract = app(ExamReview::class);
                    $result = $reviewContract->result($review, $reviewContext);
                    if (in_array($result, ['diversity', 'adaptation'], true)) {
                        $context['repeated_statements'] = array_column($content['questions'], 'statement');
                        $context['personalization_feedback'] = $reviewContract->message($result);
                    }
                    if ($this->geminiOnly() && $result !== 'approved') {
                        $this->retryGeminiContent($context, $reviewContract->message($result));
                    }
                    if ($result === 'incomplete' && $canRecover && !$regenerated && !$reviewRetried && $this->remainingBudget($started) >= 5) {
                        $reviewRetried = true;
                        $provider = $this->nextProvider($provider) ?? $provider;
                        $this->progress?->put('provider', $provider);
                        Log::info('ai_review_recovery', ['reason' => 'incomplete', 'action' => 'review', 'provider' => $provider]);
                        // Repete só o parecer, com as mesmas questões e fontes. Não transforma campos ausentes em aprovação.
                        $review = $ask('review', $reviewContext);
                        $result = $reviewContract->result($review, $reviewContext);
                    }
                    if ($result === 'approved') break;
                    if ($result === 'incomplete' || !$canRecover || $regenerated || $this->remainingBudget($started) < 15) {
                        Log::warning('ai_review_rejected', ['reason' => $result, 'provider' => $provider, 'regenerated' => $regenerated]);
                        throw new RuntimeException($reviewContract->message($result));
                    }
                    $context['generation_feedback'] = 'A revisão rejeitou a prova anterior ('.$result.'): '.$reviewContract->message($result).' Gere uma nova prova completa seguindo matéria, tópicos, cobertura e fontes permitidas. Adapte o apoio ao perfil. Preserve a distribuição exigida.';
                } catch (ValidationException $error) {
                    Log::warning('ai_content_invalid', ['provider' => $provider, 'reason' => collect($error->errors())->flatten()->first()]);
                    if ($this->geminiOnly()) $this->retryGeminiContent($context, (string) collect($error->errors())->flatten()->first());
                    if (!$canRecover || $regenerated || $this->remainingBudget($started) < 15) throw $error;
                    $context['generation_feedback'] = 'A prova anterior falhou na validação de estrutura, distribuição, alternativas ou repetição. Gere uma nova prova completa com o total e os tipos exatos, quatro alternativas distintas e gabaritos coerentes. Preserve os conteúdos e as fontes.';
                }
                $regenerated = true;
                // Uma pausa de cota deve retomar esta recuperação, não reprovar outra vez a resposta original.
                $this->progress->put('regeneration_context', $context);
                $provider = $this->nextProvider($provider) ?? $provider;
                $this->progress?->put('provider', $provider);
                Log::info('ai_review_recovery', ['action' => 'regenerate', 'provider' => $provider]);
            }
            $content['objectiveCount'] = $objective;
            $content = app(MathVerificationService::class)->verify($exam->subject, $content);
            $exam->content = $content;
            $exam->external_research = $research;
            $exam->status = 'draft';
            $exam->save();

            return $exam;
        } catch (AiDeferred $e) {
            $this->progress?->postpone();
            $keepProgress = true;
            throw $e;
        } finally {
            if (!$keepProgress) $this->progress?->clear();
            $this->progress = null;
            $lock->release();
        }
    }

    protected function remainingBudget(int $started): int
    {
        return max(0, (int) floor(110 - (hrtime(true) - $started) / 1e9));
    }

    /** Retoma uma correção no mesmo provedor, sem reutilizar a resposta já rejeitada. */
    private function retryGeminiContent(array $context, string $reason): never
    {
        $attempt = (int) $this->progress->get('gemini_content_retries');
        if ($attempt >= 4) throw new RuntimeException('O Gemini não corrigiu a prova após quatro tentativas de recuperação. '.$reason.' O rascunho foi preservado.');
        $context['recovery_attempt'] = ++$attempt;
        $context['generation_feedback'] = 'Corrija a prova anterior: '.$reason
            .' Gere UMA prova completa com a quantidade e distribuição exatas. Preserve matéria, tópicos e fontes. '
            .'Use novos dados e situações, sem repetir exclude ou repeated_statements. O perfil adapta somente o apoio.';
        $this->progress->put('gemini_content_retries', $attempt);
        $this->progress->put('regeneration_context', $context);
        $this->progress->put('provider', 'gemini');
        Log::info('gemini_content_recovery', ['attempt' => $attempt, 'reason' => $reason]);
        throw new AiDeferred(6, 'continuing');
    }

    /** Executa geração ou revisão com prazos próprios e fallback de Gemini para Groq quando configurado. */
    private function ask(string &$provider, string $stage, array $context, string $userId, ?int $timeoutLimit = null): array
    {
        $key = 'stage:'.hash('sha256', json_encode([$stage === 'generation' ? 'generation' : $provider, $stage, $context]));
        if (($cached = $this->progress?->get($key)) !== null) {
            $order = ['gemini' => 0, 'groq' => 1, 'ollama' => 2, 'mistral' => 0];
            if (($order[$cached['provider']] ?? 0) >= ($order[$provider] ?? 0)) $provider = $cached['provider'];
            return $cached['data'];
        }
        while (true) {
            $this->progress?->put('provider', $provider);
            try {
                $data = $provider === 'ollama'
                    ? app(OllamaExamService::class)->run($stage, $context, $userId, fn () => 110, $this->progress)
                    : $this->askUncached($provider, $stage, $context, $userId, $timeoutLimit);
                break;
            } catch (RuntimeException|ValidationException $e) {
                if ($e instanceof AiProviderRefusal) throw $e;
                if ($this->geminiOnly()) {
                    if ($e instanceof AiDeferred) throw $e;
                    if ($e instanceof AiResponseException) {
                        $retryKey = 'response-retries:'.$key;
                        $attempt = (int) $this->progress?->get($retryKey);
                        if ($attempt < 3) {
                            $this->progress?->put($retryKey, $attempt + 1);
                            throw new AiDeferred(15);
                        }
                    }
                    throw $e;
                }
                if ($e instanceof AiDeferred && $provider === 'gemini') throw $e;
                if ($e instanceof AiDeferred && $e->stage !== 'waiting_provider') throw $e;
                // Uma pausa curta de cota é mais rápida que reiniciar a prova no computador.
                // Após duas retomadas sem sucesso, mantém a reserva local como última opção.
                if ($e instanceof AiDeferred && $provider === 'groq' && $e->seconds <= 300) {
                    $waitKey = 'rate-waits:'.$key;
                    $waits = (int) $this->progress?->get($waitKey);
                    if ($waits < 2 || !OllamaExamService::configured()) {
                        $this->progress?->put($waitKey, $waits + 1);
                        throw $e;
                    }
                }
                $next = $this->nextProvider($provider);
                if (!$next) throw $e;
                Log::info('ai_fallback', ['from' => $provider, 'to' => $next, 'stage' => $stage]);
                $provider = $next;
                $this->progress?->put('provider', $provider);
            }
        }
        $this->progress?->put($key, ['provider' => $provider, 'data' => $data]);
        return $data;
    }

    private function nextProvider(string $provider): ?string
    {
        if ($this->geminiOnly()) return null;
        if ($provider === 'gemini' && config('provaai.groq_key')) return 'groq';
        if (in_array($provider, ['gemini', 'groq'], true) && OllamaExamService::configured()) return 'ollama';
        return null;
    }

    private function askUncached(string &$provider, string $stage, array $context, string $userId, ?int $timeoutLimit = null): array
    {
        $instruction = file_get_contents(resource_path('prompts/'.$stage.'.txt'));
        $review = $stage === 'review';
        $hasFallback = !$this->geminiOnly() && ((bool) config('provaai.groq_key') || OllamaExamService::configured());
        $start = microtime(true);
        try {
            if ($provider === 'gemini') {
                try {
                    $budget = $hasFallback ? ($review ? 10 : 35) : ($review ? 25 : 90);
                    // Reserva tempo para a pesquisa opcional sem ampliar o prazo da fila existente.
                    if (!empty($context['sources']['allow_external'])) $budget = min($budget, $review ? 20 : 75);
                    if ($timeoutLimit !== null) $budget = min($budget, $timeoutLimit);
                    $model = config('provaai.gemini_model');
                    $generationConfig = ['responseMimeType' => 'application/json', 'maxOutputTokens' => $review ? 2048 : 12000, 'temperature' => $review ? 0 : .7];
                    $generationConfig['responseJsonSchema'] = $review
                        ? app(ExamReview::class)->schema($context)
                        : app(GeneratedExamContent::class)->geminiSchema($context['count'], $context['distribution']['objective']);
                    $send = fn (int $timeout) => app(AiUsage::class)->request($userId, 'gemini', $model, $stage, fn () => Http::connectTimeout(min(8, $timeout))->timeout($timeout)->withHeaders(['x-goog-api-key' => config('provaai.gemini_key')])
                        ->post('https://generativelanguage.googleapis.com/v1beta/models/'.rawurlencode($model).':generateContent', [
                            'systemInstruction' => ['parts' => [['text' => $instruction]]], 'contents' => [['parts' => [['text' => json_encode($context, JSON_UNESCAPED_UNICODE)]]]],
                            'generationConfig' => $generationConfig,
                        ]));
                    // Com reserva configurada, troca direto para Groq; sem ela, recupera falhas transitórias.
                    $response = app(GeminiRetry::class)->send($send, $budget, $stage, ($hasFallback || $this->geminiOnly()) ? 1 : 3);
                    if (! $response->successful()) {
                        Log::warning('gemini_request_failed', ['stage' => $stage, 'model' => $model, 'status' => $response->status()]);
                        if ($this->geminiOnly() && in_array($response->status(), [408, 500, 502, 503, 504], true)) {
                            $this->deferGeminiTransient($stage, $context);
                        }
                        if ($hasFallback && (in_array($response->status(), [400, 401, 403, 404, 408, 429]) || $response->serverError())) {
                            throw new ConnectionException('Gemini indisponível');
                        }
                        throw new RuntimeException(match ($response->status()) {
                            429 => 'O Gemini atingiu o limite de uso. Aguarde antes de tentar novamente.',
                            401, 403 => 'O Gemini recusou o acesso. A equipe responsável precisa verificar a chave e as permissões.',
                            404 => 'O modelo do Gemini não está disponível. A equipe responsável precisa verificar a configuração.',
                            408, 500, 502, 503, 504 => 'O Gemini está temporariamente indisponível. Tente novamente neste rascunho em alguns instantes.',
                            default => 'O Gemini não aceitou o pedido. O rascunho foi preservado.',
                        });
                    }
                    $payload = $response->json();
                    $candidate = $payload['candidates'][0] ?? [];
                    if (isset($payload['promptFeedback']['blockReason']) || !in_array($candidate['finishReason'] ?? 'STOP', ['STOP', 'MAX_TOKENS'], true)) {
                        throw new AiProviderRefusal('O Gemini interrompeu a resposta. Revise o pedido ou reduza a quantidade de questões.');
                    }
                    if (($candidate['finishReason'] ?? 'STOP') === 'MAX_TOKENS') throw new AiResponseException('O Gemini retornou uma resposta truncada. O rascunho foi preservado.');
                    $text = '';
                    foreach ($candidate['content']['parts'] ?? [] as $p) {
                        if (empty($p['thought'])) {
                            $text .= $p['text'] ?? '';
                        }
                    }

                    return $this->decode($text);
                } catch (ConnectionException|AiResponseException $e) {
                    if ($this->geminiOnly() && $e instanceof ConnectionException) $this->deferGeminiTransient($stage, $context);
                    if (! $hasFallback) {
                        if ($e instanceof AiResponseException) throw $e;
                        throw new RuntimeException('O Gemini demorou demais ou está indisponível.');
                    }
                    // A troca vale também para as próximas etapas desta geração, pois provider é passado por referência.
                    $provider = $this->nextProvider('gemini');
                    $this->progress?->put('provider', $provider);
                    if ($provider === 'ollama') return app(OllamaExamService::class)->run($stage, $context, $userId, fn () => 110, $this->progress);
                    Log::info('ai_fallback', ['from' => 'gemini', 'to' => 'groq', 'stage' => $stage,
                        'reason' => $e instanceof AiResponseException ? 'invalid_response' : 'request_failed']);
                }
            }
            $groq = $provider === 'groq';
            $key = config($groq ? 'provaai.groq_key' : 'provaai.mistral_key');
            if (! $key) {
                throw new RuntimeException('A chave do provedor não está configurada.');
            }
            if ($groq) {
                $this->progress?->put('provider', 'groq');
                return app(GroqExamService::class)->run($stage, $context, $userId,
                    fn () => max(0, (int) floor(($timeoutLimit ?? 110) - (microtime(true) - $start))), $this->progress);
            }
            $body = ['model' => config('provaai.mistral_model'), 'messages' => [['role' => 'system', 'content' => $instruction], ['role' => 'user', 'content' => json_encode($context, JSON_UNESCAPED_UNICODE)]],
                'response_format' => ['type' => 'json_object'], 'temperature' => $review ? 0 : .7];
            $body['max_tokens'] = $review ? 2048 : 12000;
            $timeout = $review ? 15 : 40;
            if ($timeoutLimit !== null) {
                $timeout = min($timeout, (int) floor($timeoutLimit - (microtime(true) - $start)));
                if ($timeout < 1) throw new RuntimeException('O prazo desta etapa terminou. O rascunho foi preservado; tente novamente.');
            }
            $response = app(AiUsage::class)->request($userId, $provider, $body['model'], $stage, fn () => Http::withToken($key)->connectTimeout(min(8, $timeout))->timeout($timeout)->post('https://api.mistral.ai/v1/chat/completions', $body));
            if (! $response->successful()) {
                throw new RuntimeException($response->status() === 429 ? 'O provedor atingiu o limite de uso. Aguarde antes de tentar novamente.' : 'O provedor não concluiu a etapa. Confira a configuração e tente novamente.');
            }
            $choice = $response->json('choices.0');
            if (($choice['finish_reason'] ?? null) !== 'stop' || ! empty($choice['message']['refusal'])) {
                throw new RuntimeException('A IA retornou uma resposta incompleta ou recusou o pedido.');
            }

            return $this->decode($choice['message']['content'] ?? '');
        } catch (ConnectionException $e) {
            throw new RuntimeException('A IA demorou demais. O rascunho foi preservado.');
        } finally {
            Log::info('ai_stage', ['provider' => $provider, 'stage' => $stage, 'duration_ms' => round((microtime(true) - $start) * 1000)]);
        }
    }

    private function deferGeminiTransient(string $stage, array $context): never
    {
        $key = 'transient-retries:'.hash('sha256', json_encode([$stage, $context]));
        $attempt = (int) $this->progress?->get($key);
        if ($attempt >= 5) throw new RuntimeException('O Gemini continua indisponível após cinco retomadas. O rascunho foi preservado.');
        $this->progress?->put($key, $attempt + 1);
        throw new AiDeferred(min(120, 15 * (2 ** $attempt)));
    }

    /** Exige uma resposta JSON estruturada e converte falhas do provedor em mensagem compreensível. */
    private function decode(string $text): array
    {
        try {
            $value = json_decode($text, true, 64, JSON_THROW_ON_ERROR);
        } catch (\Throwable) {
            throw new AiResponseException('A IA retornou conteúdo inválido. Tente novamente.');
        }
        if (! is_array($value) || array_is_list($value)) {
            throw new AiResponseException('Resposta inválida da IA.');
        }

        return $value;
    }
}
