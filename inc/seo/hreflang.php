<?php

if (!defined('ABSPATH')) {
    exit;
}

// Polylang skips paged archives before applying pll_rel_hreflang_attributes.
add_action('wp_head', 'frame_archive_hreflang', 2);
function frame_archive_hreflang()
{
    global $wp_query, $wp_rewrite;

    if (!is_paged() || is_404() || !(is_home() || is_category()) || !function_exists('pll_current_language')) {
        return;
    }

    $page = (int) get_query_var('paged');
    $per_page = (int) $wp_query->get('posts_per_page');
    $current = pll_current_language();
    $urls = [];

    foreach (['ru', 'en'] as $lang) {
        if (is_category()) {
            $id = pll_get_term(get_queried_object_id(), $lang);
            $url = $id ? get_category_link($id) : '';
        } else {
            $id = pll_get_post(get_option('page_for_posts'), $lang);
            $url = $id && get_post_status($id) === 'publish' ? get_permalink($id) : '';
        }

        if (!$url || is_wp_error($url)) {
            return;
        }

        // Translated archives can have fewer posts. Check only the first ID on the target page.
        if ($lang !== $current) {
            $posts = get_posts([
                'lang' => $lang,
                'cat' => is_category() ? $id : 0,
                'post_status' => 'publish',
                'fields' => 'ids',
                'posts_per_page' => 1,
                'offset' => ($page - 1) * $per_page,
                'suppress_filters' => false,
            ]);
            if (!$posts) {
                return;
            }
        }

        $urls[$lang] = $wp_rewrite->using_permalinks()
            ? user_trailingslashit(trailingslashit($url) . $wp_rewrite->pagination_base . '/' . $page, 'paged')
            : add_query_arg('paged', $page, $url);
    }

    foreach ($urls as $lang => $url) {
        printf('<link rel="alternate" href="%s" hreflang="%s" />' . "\n", esc_url($url), esc_attr($lang));
    }
}
