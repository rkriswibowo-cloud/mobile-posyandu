<?php
// Skrining awal dari posyandu_app/includes/helpers.php.
function usia_bulan($tanggal_lahir, $tanggal_acuan = null) {
    $lahir = new DateTime($tanggal_lahir);
    $acuan = new DateTime($tanggal_acuan ?: date('Y-m-d'));
    $diff = $lahir->diff($acuan);
    return max(0, ($diff->y * 12) + $diff->m);
}

function who_standard($jenis_kelamin, $umur_bulan) {
    // Estimasi ringkas acuan pertumbuhan WHO untuk kebutuhan skrining awal.
    // Hasil dari perhitungan ini bukan merupakan diagnosis medis.
    $umur_bulan = max(0, min(60, (int)$umur_bulan));
    $boy_weight = [3.3,4.5,5.6,6.4,7.0,7.5,7.9,8.3,8.6,8.9,9.2,9.4,9.6,9.9,10.1,10.3,10.5,10.7,10.9,11.1,11.3,11.5,11.8,12.0,12.2,12.4,12.7,12.9,13.1,13.3,13.5,13.7,13.9,14.1,14.3,14.5,14.7,14.9,15.1,15.3,15.5,15.7,15.9,16.1,16.3,16.5,16.7,16.9,17.1,17.3,17.5,17.7,17.9,18.1,18.3,18.5,18.7,18.9,19.1,19.3,19.5];
    $girl_weight = [3.2,4.2,5.1,5.8,6.4,6.9,7.3,7.6,7.9,8.2,8.5,8.7,8.9,9.2,9.4,9.6,9.8,10.0,10.2,10.4,10.6,10.9,11.1,11.3,11.5,11.7,11.9,12.1,12.3,12.5,12.7,12.9,13.1,13.3,13.5,13.7,13.9,14.1,14.3,14.5,14.7,14.9,15.1,15.3,15.5,15.7,15.9,16.1,16.3,16.5,16.7,16.9,17.1,17.3,17.5,17.7,17.9,18.1,18.3,18.5,18.7];
    $boy_height = [49.9,54.7,58.4,61.4,63.9,65.9,67.6,69.2,70.6,72.0,73.3,74.5,75.7,76.9,78.0,79.1,80.2,81.2,82.3,83.2,84.2,85.1,86.0,86.9,87.8,88.7,89.6,90.4,91.2,91.9,92.7,93.4,94.1,94.8,95.4,96.1,96.7,97.4,98.0,98.6,99.2,99.9,100.4,101.0,101.6,102.2,102.8,103.3,103.9,104.4,105.0,105.6,106.1,106.7,107.2,107.8,108.3,108.9,109.4,110.0,110.5];
    $girl_height = [49.1,53.7,57.1,59.8,62.1,64.0,65.7,67.3,68.7,70.1,71.5,72.8,74.0,75.2,76.4,77.5,78.6,79.7,80.7,81.7,82.7,83.7,84.6,85.5,86.4,87.3,88.2,89.0,89.8,90.6,91.4,92.2,92.9,93.6,94.4,95.1,95.7,96.4,97.1,97.7,98.4,99.0,99.7,100.3,100.9,101.5,102.1,102.7,103.3,103.9,104.5,105.0,105.6,106.2,106.7,107.3,107.8,108.4,108.9,109.4,110.0];
    $is_boy = strtoupper($jenis_kelamin) === 'L';
    $w = $is_boy ? $boy_weight[$umur_bulan] : $girl_weight[$umur_bulan];
    $h = $is_boy ? $boy_height[$umur_bulan] : $girl_height[$umur_bulan];
    return [
        'bb_median' => $w,
        'bb_min' => round($w * 0.80, 2),
        'bb_max' => round($w * 1.20, 2),
        'tb_median' => $h,
        'tb_min' => round($h * 0.94, 2),
        'tb_max' => round($h * 1.06, 2),
    ];
}

function status_gizi_otomatis($jenis_kelamin, $tanggal_lahir, $tanggal_periksa, $berat_badan, $tinggi_badan) {
    // Fungsi ini menghitung estimasi/skrining awal status pertumbuhan balita.
    // Hasil perhitungan ini adalah indikator awal dan bukan merupakan diagnosis medis.
    $umur = usia_bulan($tanggal_lahir, $tanggal_periksa);
    $std = who_standard($jenis_kelamin, $umur);
    $berat_badan = (float)$berat_badan;
    $tinggi_badan = (float)$tinggi_badan;

    if ($tinggi_badan < $std['tb_min']) {
        return 'Risiko Stunting';
    }
    if ($berat_badan < $std['bb_min']) {
        return 'Kurang';
    }
    if ($berat_badan > $std['bb_max']) {
        return 'Lebih';
    }
    return 'Normal';
}

