<?php


add_action('phpmailer_init', function ($phpmailer) {

    $phpmailer->isSMTP();

    $phpmailer->Host       = SMTP_HOST;
    $phpmailer->Port       = SMTP_PORT;
    $phpmailer->SMTPAuth   = true;
    $phpmailer->Username   = SMTP_USER;
    $phpmailer->Password   = SMTP_PASSWORD;
    $phpmailer->SMTPSecure = SMTP_SECURE;
    $phpmailer->CharSet    = 'UTF-8';

    $phpmailer->setFrom(
        SMTP_FROM,
        SMTP_FROM_NAME,
        false
    );

    // Force IPv4
    $ip = gethostbyname(SMTP_HOST);

    if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_IPV4)) {
        $phpmailer->Host = $ip;
        $phpmailer->SMTPOptions['ssl']['peer_name'] = SMTP_HOST;
    }
}, 10);
