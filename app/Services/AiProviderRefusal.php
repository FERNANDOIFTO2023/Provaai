<?php

namespace App\Services;

/** Uma recusa explícita do provedor não aciona outra IA para contorná-la. */
class AiProviderRefusal extends \RuntimeException {}
