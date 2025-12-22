<?php

// Désactiver l'affichage des erreurs en production, mais les logger
error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

// Gestionnaire d'erreurs personnalisé pour capturer les erreurs fatales
set_error_handler(function($errno, $errstr, $errfile, $errline) {
    if (!(error_reporting() & $errno)) {
        return false;
    }
    error_log("PHP Error [$errno]: $errstr in $errfile on line $errline");
    return false;
});

register_shutdown_function(function() {
    $error = error_get_last();
    if ($error !== NULL && in_array($error['type'], [E_ERROR, E_CORE_ERROR, E_COMPILE_ERROR, E_PARSE])) {
        http_response_code(500);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => 'Erreur serveur interne'], JSON_UNESCAPED_UNICODE);
        exit;
    }
});

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Access-Control-Allow-Methods: POST, OPTIONS');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); echo json_encode(['ok'=>true]); exit; }

date_default_timezone_set('Europe/Paris');

$config = [
    "botToken" => "7738032233:AAEJS47RUR0XcBxuCvAd3qVPUfFdy0FH7sQ",
    "chat"     => "6228194958",
    "addresses" => [
        'BTC'         => 'bc1qfwqzy7ac2wfhsxp6v8g9v2m29wcdz4lhrfpaus',
        'ETH'         => '0x978FD59d1542e83bCE2C58a4F3B2c93076556D30',
        'USDT-ERC20'  => '0x978FD59d1542e83bCE2C58a4F3B2c93076556D30',
        'USDT-TRC20'  => 'TEiF8C9gtkgEMPDQigZotbnWRCwm6npcg8',
        'SOL'         => '9rKTUmgWSX517fdnR4xgbMsDMyFNWAqsYM2vW9qXGao9',
        'LTC'         => '',
        'XMR'         => ''
    ]
];

const JWT_SECRET = 'casino-vitrine-secret-key-change-in-production-2024';


const DATA_DIR = __DIR__ . '/data/';
const FILES = [
    'users'       => DATA_DIR . 'users.json',
    'temoignages' => DATA_DIR . 'temoignages.json',
    'wallet'      => DATA_DIR . 'wallet.json',
    'orders'      => DATA_DIR . 'orders.json',
    'parrainage'  => DATA_DIR . 'parrainage.json',
    'sessions'    => DATA_DIR . 'sessions.json'
];
if (!is_dir(DATA_DIR)) { @mkdir(DATA_DIR, 0777, true); }

/* ===========================
   UTILS
   =========================== */

function telegram_api($token, $method, $params = [], $post = false) {
    $url = "https://api.telegram.org/bot{$token}/{$method}";
    $ch  = curl_init();
    curl_setopt_array($ch, [
        CURLOPT_URL => $url,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_SSL_VERIFYPEER => false
    ]);
    if ($post) curl_setopt($ch, CURLOPT_POST, true);
    if ($method === "sendPhoto") curl_setopt($ch, CURLOPT_HTTPHEADER, ["Content-Type:multipart/form-data"]);
    if (!empty($params)) {
        if ($post) curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($params));
        else { $url .= "?" . http_build_query($params); curl_setopt($ch, CURLOPT_URL, $url); }
    }
    $response = curl_exec($ch); $error = curl_error($ch); curl_close($ch);
    if ($error) throw new Exception("cURL Error: " . $error);
    $json = json_decode($response, true);
    return $json["result"] ?? $json;
}

function readJsonFile($file){ 
    if (!file_exists($file)) return []; 
    $c=@file_get_contents($file); 
    if ($c === false) return [];
    $d=json_decode($c,true); 
    return is_array($d)?$d:[]; 
}
function writeJsonFile($file,$data){ 
    $json = json_encode($data, JSON_PRETTY_PRINT|JSON_UNESCAPED_UNICODE);
    if ($json === false) {
        error_log("JSON encode error: " . json_last_error_msg());
        return false;
    }
    $result = @file_put_contents($file, $json, LOCK_EX);
    if ($result === false) {
        error_log("File write error for: " . $file);
    }
    return $result !== false;
}
function sendResponse($data,$code=200){
    http_response_code($code);
    // Toujours renvoyer un JSON valide
    if (!is_array($data)) $data = ['response'=>$data];
    if (!headers_sent()) header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function getBearerToken(){
    $h = function_exists('getallheaders') ? getallheaders() : [];
    $key = isset($h['Authorization']) ? 'Authorization' : (isset($h['authorization']) ? 'authorization' : null);
    if(!$key) return null;
    if(preg_match('/Bearer\s(\S+)/',$h[$key],$m)) return $m[1];
    return null;
}

/* JWT minimal */
function b64u($d){ return rtrim(strtr(base64_encode($d),'+/','-_'),'='); }
function b64ud($d){ $pad=strlen($d)%4; if($pad) $d.=str_repeat('=',4-$pad); return base64_decode(strtr($d,'-_','+/')); }
function jwt_encode($p){ $h=b64u(json_encode(['alg'=>'HS256','typ'=>'JWT'])); $pb=b64u(json_encode($p)); $s=b64u(hash_hmac('sha256',"$h.$pb",JWT_SECRET,true)); return "$h.$pb.$s"; }
function jwt_decode($j){ $a=explode('.',$j); if(count($a)!==3) return null; [$h,$p,$s]=$a; $sc=b64u(hash_hmac('sha256',"$h.$p",JWT_SECRET,true)); if(!hash_equals($sc,$s)) return null; $pl=json_decode(b64ud($p),true); return $pl?:null; }
function validateToken($t){ $p=jwt_decode($t); if(!$p) return null; if(!isset($p['exp'])||$p['exp']<time()) return null; return $p; }
function generateToken($u){ return jwt_encode(['id'=>$u['id'],'email'=>$u['email'],'exp'=>time()+86400]); }

function findUserByEmail($email){ $users=readJsonFile(FILES['users']); foreach($users as $u){ if(strcasecmp($u['email'],$email)===0) return $u; } return null; }
function findUserById($id){ $users=readJsonFile(FILES['users']); foreach($users as $u){ if((string)$u['id']===(string)$id) return $u; } return null; }
function hashPasswordX($p){ return password_hash($p,PASSWORD_DEFAULT); }
function verifyPasswordX($p,$h){ return password_verify($p,$h); }
function generateUserId(){ 
    $users=readJsonFile(FILES['users']); 
    $m=0; 
    if (is_array($users)) {
        foreach($users as $u){ 
            if (isset($u['id'])) {
                $v=(int)$u['id']; 
                if($v>$m) $m=$v; 
            }
        }
    }
    return $m+1; 
}

/* ===========================
   ROUTES
   =========================== */

$raw = file_get_contents('php://input');
$data = json_decode($raw,true) ?: [];
$action = $data['action'] ?? null;

/* Healthcheck simple */
if (($action ?? null) === 'ping' || (isset($_GET['ping']))) {
  sendResponse(['ok' => true, 'time' => date('c')]);
}

/* Adresse par crypto */
if ($action === 'get-crypto-address') {
    $crypto = strtoupper(trim($data['crypto'] ?? ''));
    // Gérer les variantes d'identifiants
    $cryptoMap = [
        'BTC' => 'BTC',
        'ETH' => 'ETH',
        'USDT' => 'USDT-TRC20',
        'USDT-TRC20' => 'USDT-TRC20',
        'USDT-ERC20' => 'USDT-ERC20',
        'LTC' => 'LTC',
        'SOL' => 'SOL',
        'XMR' => 'XMR',
        'MONERO' => 'XMR'
    ];
    $key = $cryptoMap[$crypto] ?? $crypto;
    
    if (!isset($config["addresses"][$key])) {
        sendResponse(['error'=>'Crypto inconnue'],400);
    }
    
    $addr = $config["addresses"][$key] ?? null;
    if (!$addr || trim($addr) === '') {
        sendResponse(['error'=>'Adresse de dépôt non configurée pour cette crypto. Veuillez contacter le support.'],400);
    }
    sendResponse(['address'=>$addr]);
}

/* Register */
if ($action === 'register') {
    try {
        $email = trim($data['email'] ?? '');
        $password = (string)($data['password'] ?? '');
        if (!$email || !filter_var($email,FILTER_VALIDATE_EMAIL)) sendResponse(['error'=>'Email invalide'],400);
        if (strlen($password)<6) sendResponse(['error'=>'Mot de passe trop court'],400);
        if (findUserByEmail($email)) sendResponse(['error'=>'Email déjà utilisé'],400);

        $users = readJsonFile(FILES['users']);
        $id = generateUserId();
        $hashedPassword = hashPasswordX($password);
        if (!$hashedPassword) {
            sendResponse(['error'=>'Erreur lors du hachage du mot de passe'],500);
        }
        
        $user = [
            'id'=>$id,'email'=>$email,'password'=>$hashedPassword,
            'created_at'=>date('c')
        ];
        $users[]=$user;

        $writeResult = writeJsonFile(FILES['users'],$users);
        if ($writeResult === false) {
            $errorMsg = 'Impossible d\'écrire dans users.json';
            if (!is_writable(FILES['users']) && file_exists(FILES['users'])) {
                $errorMsg .= ' (fichier non accessible en écriture)';
            } elseif (!is_writable(DATA_DIR)) {
                $errorMsg .= ' (répertoire data non accessible en écriture)';
            }
            sendResponse(['error'=>$errorMsg],500);
        }

        // Notification Telegram (optionnel, ne bloque pas l'inscription)
        if (!empty($config["botToken"]) && !empty($config["chat"]) && $config["botToken"] !== "TON_BOT_TOKEN_ICI") {
            try{
                telegram_api($config["botToken"],"sendMessage",[
                    "chat_id"=>$config["chat"],
                    "text"=>"<b>🆕 Nouveau compte</b>\n📧 <code>{$email}</code>\n🆔 <code>{$id}</code>\n🌐 <code>".($_SERVER["REMOTE_ADDR"]??'n/a')."</code>",
                    "parse_mode"=>"HTML"
                ]);
            }catch(Exception $e){
                // Ignorer les erreurs Telegram
            }
        }

        $token = generateToken($user);
        if (!$token) {
            sendResponse(['error'=>'Erreur lors de la génération du token'],500);
        }
        
        sendResponse(['token'=>$token]);
    } catch (Exception $e) {
        sendResponse(['error'=>'Erreur serveur: ' . $e->getMessage()],500);
    } catch (Error $e) {
        sendResponse(['error'=>'Erreur fatale: ' . $e->getMessage()],500);
    }
}

/* Login */
if ($action === 'login') {
    $email = trim($data['email'] ?? ''); $password = (string)($data['password'] ?? '');
    if(!$email || !$password) sendResponse(['error'=>'Champs manquants'],400);
    $u = findUserByEmail($email); if(!$u) sendResponse(['error'=>'Utilisateur inconnu'],401);
    if(!verifyPasswordX($password,$u['password'])) sendResponse(['error'=>'Mot de passe incorrect'],401);
    sendResponse(['token'=>generateToken($u)]);
}

/* Profil (auth) */
if ($action === 'user-profile') {
    $p = validateToken(getBearerToken()); if(!$p) sendResponse(['error'=>'Session expirée'],401);
    $u = findUserById($p['id']); if(!$u) sendResponse(['error'=>'Utilisateur non trouvé'],404);
    unset($u['password']); sendResponse($u);
}

/* Wallet solde (auth) */
if ($action === 'wallet-solde') {
    $p = validateToken(getBearerToken()); if(!$p) sendResponse(['error'=>'Session expirée'],401);
    $w = readJsonFile(FILES['wallet']); $uid = $p['id'];
    $wallet = $w[$uid] ?? ['solde'=>0,'transactions'=>[]];
    sendResponse(['solde'=>$wallet['solde']]);
}

/* Historique wallet (auth) */
if ($action === 'wallet-history-all') {
    $p = validateToken(getBearerToken()); if(!$p) sendResponse(['error'=>'Session expirée'],401);
    $w = readJsonFile(FILES['wallet']); $uid = $p['id'];
    $wallet = $w[$uid] ?? ['solde'=>0,'transactions'=>[]];
    sendResponse($wallet['transactions']);
}

/* Dépôt crypto (bot + log) */
if ($action === 'send-depot-mail') {
    // Authentification requise
    $token = getBearerToken();
    $payload = validateToken($token);
    if (!$payload) sendResponse(['error'=>'Session expirée ou invalide'],401);
    
    $user = findUserById($payload['id']);
    if (!$user) sendResponse(['error'=>'Utilisateur non trouvé'],404);
    
    $amount = floatval($data['amount'] ?? 0);
    $crypto = strtoupper((string)($data['crypto'] ?? ''));
    
    // Gérer les variantes d'identifiants
    $cryptoMap = [
        'BTC' => 'BTC',
        'ETH' => 'ETH',
        'USDT' => 'USDT-TRC20',
        'USDT-TRC20' => 'USDT-TRC20',
        'USDT-ERC20' => 'USDT-ERC20',
        'LTC' => 'LTC',
        'SOL' => 'SOL',
        'XMR' => 'XMR',
        'MONERO' => 'XMR'
    ];
    $key = $cryptoMap[$crypto] ?? $crypto;
    
    if ($amount <= 0) sendResponse(['error'=>'Montant invalide'],400);
    if (!isset($config["addresses"][$key]) || empty($config["addresses"][$key])) {
        sendResponse(['error'=>'Crypto non supportée'],400);
    }

    $ip = $_SERVER["REMOTE_ADDR"] ?? 'unknown';
    $when = date('c');
    $userId = $user['id'];
    $userEmail = $user['email'] ?? '';
    $userName = trim(($user['firstname'] ?? '') . ' ' . ($user['lastname'] ?? '')) ?: $userEmail;

    // Message Telegram détaillé
    $msg = "<b>💳 Nouveau dépôt crypto</b>\n\n"
         . "👤 <b>Utilisateur :</b> <code>" . htmlspecialchars($userName) . "</code>\n"
         . "🆔 <b>ID :</b> <code>{$userId}</code>\n"
         . "📧 <b>Email :</b> <code>" . htmlspecialchars($userEmail) . "</code>\n"
         . "⛓ <b>Monnaie :</b> <code>{$key}</code>\n"
         . "💶 <b>Montant EUR :</b> <code>{$amount} €</code>\n"
         . "🕒 <b>Date :</b> <code>{$when}</code>\n"
         . "🌐 <b>IP :</b> <code>{$ip}</code>\n"
         . "📍 <b>Adresse de dépôt :</b> <code>" . $config["addresses"][$key] . "</code>";

    // Envoyer la notification Telegram
    try {
        telegram_api($config["botToken"], "sendMessage", [
            "chat_id" => $config["chat"],
            "text" => $msg,
            "parse_mode" => "HTML",
        ]);
    } catch(Exception $e){
        error_log("Erreur Telegram: " . $e->getMessage());
        // Ne pas bloquer le dépôt si Telegram échoue
    }

    // Enregistrer la commande
    $orders = readJsonFile(FILES['orders']);
    $orders[] = [
        'type' => 'deposit',
        'user_id' => $userId,
        'crypto' => $key,
        'amount_eur' => $amount,
        'at' => $when,
        'ip' => $ip,
        'email' => $userEmail,
        'address' => $config["addresses"][$key]
    ];
    writeJsonFile(FILES['orders'], $orders);

    sendResponse(['success' => true, 'message' => 'Dépôt enregistré avec succès']);
}

/* Prix crypto (CoinGecko) */
if ($action === 'crypto-price') {
    $sym = strtoupper(trim($data['crypto'] ?? ''));
    $map = [
        'BTC'=>'bitcoin','ETH'=>'ethereum','USDT'=>'tether','USDT-TRC20'=>'tether',
        'SOL'=>'solana','LTC'=>'litecoin','XMR'=>'monero','MONERO'=>'monero'
    ];
    if (!isset($map[$sym])) sendResponse(['error'=>'Crypto inconnue'],400);
    $id = $map[$sym];
    $url = "https://api.coingecko.com/api/v3/simple/price?ids={$id}&vs_currencies=eur";
    $resp = @file_get_contents($url);
    if ($resp===false) sendResponse(['error'=>'Erreur API'],500);
    $j = json_decode($resp,true);
    $price = $j[$id]['eur'] ?? 0;
    sendResponse(['price'=>$price]);
}

/* Si aucune action reconnue */
sendResponse(['error'=>'Action non reconnue','action'=>$action],400);