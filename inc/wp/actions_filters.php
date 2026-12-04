<?php

// Author profiles are not public, including feeds and ?author=ID URLs.
add_action('template_redirect', 'frame_disable_author_archives', 0);
function frame_disable_author_archives()
{
    if (!is_author()) {
        return;
    }

    global $wp_query;
    $wp_query->set_404();
    status_header(404);
    nocache_headers();
    remove_action('template_redirect', 'redirect_canonical');
}

// Keep disabled author URLs out of WordPress and Yoast sitemaps.
add_filter('wp_sitemaps_add_provider', static function ($provider, $name) {
    return $name === 'users' ? false : $provider;
}, 10, 2);
add_filter('wpseo_sitemap_exclude_author', '__return_empty_array');

// remove body svg
remove_action('wp_body_open', 'wp_global_styles_render_svg_filters');


// menu
add_filter('nav_menu_css_class', 'nav_css_filter');
function nav_css_filter($classes)
{
    return $classes = [];
}


// remove  archive title prefix
add_filter('get_the_archive_title_prefix', '__return_empty_string');

add_filter('the_content', 'frame_wrap_content_tables', 20);
function frame_wrap_content_tables($content)
{
    if (!in_array(get_post_type(), ['post'], true)) {
        return $content;
    }

    $parts = wp_html_split($content);
    $protected = [];
    foreach ($parts as &$part) {
        if (preg_match('~^<(/?)(script|style|pre|code|textarea)\b~i', $part, $tag)) {
            if ($tag[1] === '/') {
                if (end($protected) === strtolower($tag[2])) array_pop($protected);
            } else {
                $protected[] = strtolower($tag[2]);
            }
        }
        if ($protected) continue;
        if (preg_match('~^<table\b~i', $part)) {
            $part = '<div class="table">' . $part;
        } elseif (preg_match('~^</table\s*>$~i', $part)) {
            $part .= '</div>';
        }
    }
    unset($part);

    return implode('', $parts);
}


add_filter('wp_title', 'decode_html_chars', 10, 3);
function decode_html_chars($title, $sep, $seplocation)
{
    return wp_specialchars_decode($title, ENT_QUOTES);
}

add_filter('the_title', 'specialchars_decode');
function specialchars_decode($title)
{
    return wp_specialchars_decode($title, ENT_QUOTES);
}


add_filter('the_title', 'remove_nbsp');
function remove_nbsp($title)
{
    $title = str_replace('&nbsp;',  '', $title);
    $title = str_replace('/\s+/', ' ', $title);
    $title = preg_replace('~\x{00a0}~siu', ' ', $title);
    return $title;
}


// Применяем фильтры сразу для вывода контента, заголовков и цитат
add_filter('the_content', 'fix_all_short_words');
// add_filter('the_title', 'fix_all_short_words');
add_filter('get_the_excerpt', 'fix_all_short_words');
add_filter('widget_text', 'fix_all_short_words');

function frame_format_acf_short_words($value)
{
    if (!is_string($value)) return $value;

    return fix_all_short_words($value, "\u{00A0}");
}

add_filter('acf/format_value/type=textarea', 'frame_format_acf_short_words');
add_filter('acf/format_value/type=wysiwyg', 'frame_format_acf_short_words');

// Apply typography only to text fields used for visitor-facing copy.
foreach ([
    // Shared labels and messages.
    'field_6adca2df789c6',
    'field_6adca2e6789c7',
    'field_6adf2d8067e3c',
    'field_6adca2f8789c9',
    'field_6adf2d9f67e43',
    'field_6adca441bcdcd',
    'field_6adca466bcdce',
    'field_6adca478bcdcf',
    'field_6adf57683eb87',
    'field_6ae88ebda3a09',
    'field_6ae88e95a3a02',
    'field_6ae88e95a3a03',
    'field_6ae88edea3a0b',
    'field_6ae88edea3a0c',
    'field_6ae88edea3a0d',
    'field_6adca6c453fbc',
    'field_6adca6d653fbe',
    'field_6adcdd6bd9321',
    'field_6adcdd76d9322',
    'field_6adcde344611b',
    'field_6ade184863ff9',
    'field_6ade185163ffa',
    'field_6ade188e63ffb',
    'field_6ade189b63ffc',
    'field_6ade18eb63ffe',
    'field_6ade18f363fff',
    'field_6ade19d81e064',
    'field_6ade1c16735ea',
    // Home page.
    'field_6adcac94de253',
    'field_6adcac9cde254',
    'field_6adcacefde256',
    'field_6adcafe258b06',
    'field_6adcafec58b07',
    'field_6adcb157d8820',
    'field_6adcb162d8821',
    'field_6adcb168d8822',
    'field_6adcb175d8824',
    'field_6adcbe3aaa291',
    'field_6adcc66f8670d',
    'field_6adcc6778670e',
    'field_6adcc6a386712',
    'field_6adcc6a986713',
    'field_6adcca0427a41',
    'field_6adcca1d27a44',
    'field_6adccc3e7acc7',
    'field_6adccc677acc8',
    'field_6adccc6e7acc9',
    'field_6adccc887accb',
    'field_6adcceffa72f6',
    'field_6adcd0fd64fc5',
    'field_6adcd0fd64fc6',
    'field_6adcd0fd64fc8',
    // Project cards and author job titles.
    'field_6adcc1f4584af',
    'field_6adcc1fc584b0',
    'field_6adcc233584b4',
    'field_6adcc238584b5',
    'field_6ade12b8e173e',
    'field_6afb23652c304',
] as $field_key) {
    add_filter('acf/format_value/key=' . $field_key, 'frame_format_acf_short_words');
}

function fix_all_short_words($text, $nonbreaking_space = '&nbsp;')
{
    if (empty($text)) return $text;

    // Регулярное выражение находит любые слова длиной 1 или 2 буквы (\p{L}{1,2})
    // перед которыми есть пробел или начало строки, и заменяет следующий за ними пробел на &nbsp;
    $pattern = '/(?<=\s|^)(\p{L}{1,2})\s+(?=\p{L})/ui';
    $parts = wp_html_split($text);
    $protected = [];
    foreach ($parts as &$part) {
        if (str_starts_with($part, '<')) {
            // Preserve code and raw-text elements as well as HTML attributes.
            if (preg_match('~^<(/?)(script|style|pre|code|textarea)\b~i', $part, $tag)) {
                $name = strtolower($tag[2]);
                if ($tag[1] === '/') {
                    if (end($protected) === $name) array_pop($protected);
                } else {
                    $protected[] = $name;
                }
            }
            continue;
        }
        if ($protected) continue;
        $part = preg_replace($pattern, '${1}' . $nonbreaking_space, $part);
        $part = preg_replace('/\s+([—–-])\s+/u', $nonbreaking_space . '$1 ', $part);
    }
    unset($part);

    return implode('', $parts);
}




// placeholder image for posts
// add_action('save_post', 'custom_template_thumbnail');
function custom_template_thumbnail($post_id)
{
    $post_thumbnail = get_post_meta($post_id, $key = '_thumbnail_id', $single = true);
    if (!wp_is_post_revision($post_id)) :
        if (empty($post_thumbnail)) {
            update_post_meta($post_id, $meta_key = '_thumbnail_id', $meta_value = '191');
        }
    endif;
}




// Добавляем таблицы
add_filter('mce_buttons_2', function ($buttons) {
    $buttons[] = 'table';
    return $buttons;
});


// Подключаем модуль таблиц TinyMCE.
add_filter('mce_external_plugins', function ($plugins) {
    $plugins['table'] = get_theme_file_uri('dist/files/tinymce/table.min.js');

    return $plugins;
});

// Настройки таблиц.
add_filter('tiny_mce_before_init', function ($init) {
    $init['table_default_attributes'] = json_encode([
        'class' => 'editor-table',
    ]);

    $init['table_default_styles'] = '{}';

    return $init;
});


add_filter('big_image_size_threshold', '__return_false');
add_filter('jpeg_quality', function ($arg) {
    return 100;
});
add_filter('wp_editor_set_quality', function ($arg) {
    return 100;
});



add_filter('body_class', function ($classes) {

    $code = function_exists('pll_current_language') ? pll_current_language() : '';
    if ($code) {
        $classes[] = 'lang-' . sanitize_html_class(strtolower($code));
    }

    $classes[] = is_rtl() ? 'dir-rtl' : 'dir-ltr';

    return $classes;
});
