-- MariaDB dump 10.19  Distrib 10.4.32-MariaDB, for Win64 (AMD64)
--
-- Host: localhost    Database: db_posyandu_mobile_dev
-- ------------------------------------------------------
-- Server version	10.4.32-MariaDB

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!40101 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Current Database: `db_posyandu_mobile_dev`
--

CREATE DATABASE /*!32312 IF NOT EXISTS*/ `db_posyandu_mobile_dev` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci */;

USE `db_posyandu_mobile_dev`;

--
-- Table structure for table `balita`
--

DROP TABLE IF EXISTS `balita`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `balita` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nik` varchar(30) DEFAULT NULL,
  `nama` varchar(100) NOT NULL,
  `jenis_kelamin` enum('L','P') NOT NULL,
  `tanggal_lahir` date NOT NULL,
  `nama_ayah` varchar(100) DEFAULT NULL,
  `nama_ibu` varchar(100) DEFAULT NULL,
  `alamat` text DEFAULT NULL,
  `no_hp` varchar(20) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `nik` (`nik`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `balita`
--

LOCK TABLES `balita` WRITE;
/*!40000 ALTER TABLE `balita` DISABLE KEYS */;
INSERT INTO `balita` VALUES (1,'1000000000000001','Ananda Sintetis A','P','2024-08-10','Ayah A','Ibu A','Jl. Kenari No. 1','089900000001','2026-05-01 14:57:57'),(2,'1000000000000002','Ananda Sintetis B','L','2025-01-15','Ayah B','Ibu B','Jl. Kenari No. 2','089900000002','2026-05-01 14:57:57'),(3,'1000000000000003','Ananda Sintetis C','P','2026-02-21','Ayah C','Ibu C','Jl. Kenari No. 3','089900000003','2026-05-01 15:05:49'),(5,'1234567812345855','yasmine','P','2026-02-21','rony','citra','kediri','0812345678','2026-12-11 04:21:57');
/*!40000 ALTER TABLE `balita` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `ibu_hamil`
--

DROP TABLE IF EXISTS `ibu_hamil`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `ibu_hamil` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nik` varchar(30) DEFAULT NULL,
  `nama` varchar(100) NOT NULL,
  `tanggal_lahir` date DEFAULT NULL,
  `hpht` date DEFAULT NULL,
  `hpl` date DEFAULT NULL,
  `usia_kehamilan` int(11) DEFAULT 0,
  `tekanan_darah` varchar(20) DEFAULT NULL,
  `berat_badan` decimal(5,2) DEFAULT NULL,
  `alamat` text DEFAULT NULL,
  `no_hp` varchar(20) DEFAULT NULL,
  `catatan` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `nik` (`nik`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ibu_hamil`
--

LOCK TABLES `ibu_hamil` WRITE;
/*!40000 ALTER TABLE `ibu_hamil` DISABLE KEYS */;
INSERT INTO `ibu_hamil` VALUES (1,'1000000000000101','Ibu Hamil Sintetis','1997-03-20','2025-08-01','2026-05-08',28,'110/80',61.50,'Jl. Kenari No. 4','089900000101','Kontrol rutin','2026-05-01 14:57:57');
/*!40000 ALTER TABLE `ibu_hamil` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `jadwal_posyandu`
--

DROP TABLE IF EXISTS `jadwal_posyandu`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `jadwal_posyandu` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `tanggal` date NOT NULL,
  `jam` time NOT NULL,
  `kegiatan` varchar(150) NOT NULL,
  `lokasi` varchar(150) DEFAULT NULL,
  `keterangan` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `jadwal_posyandu`
--

LOCK TABLES `jadwal_posyandu` WRITE;
/*!40000 ALTER TABLE `jadwal_posyandu` DISABLE KEYS */;
INSERT INTO `jadwal_posyandu` VALUES (1,'2026-05-01','08:00:00','Posyandu Balita dan Imunisasi','Balai RW 01','Bawa buku KIA','2026-05-01 14:57:57'),(2,'2026-05-08','08:00:00','Pemeriksaan Ibu Hamil','Balai RW 01','Pemeriksaan rutin','2026-05-01 14:57:57'),(4,'2026-06-30','08:00:00','Imunisasi Campak','Balai RW 02','Puskesmas Kecamatan','2026-06-30 02:38:14'),(7,'2026-12-14','08:00:00','posyandu','balai desa','hdhdbshs','2026-12-11 02:03:09');
/*!40000 ALTER TABLE `jadwal_posyandu` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `jenis_imunisasi`
--

DROP TABLE IF EXISTS `jenis_imunisasi`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `jenis_imunisasi` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nama` varchar(100) NOT NULL,
  `usia_bulan` int(11) NOT NULL DEFAULT 0,
  `keterangan` text DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `jenis_imunisasi`
--

LOCK TABLES `jenis_imunisasi` WRITE;
/*!40000 ALTER TABLE `jenis_imunisasi` DISABLE KEYS */;
INSERT INTO `jenis_imunisasi` VALUES (1,'HB-0',0,'Hepatitis B saat bayi lahir'),(2,'BCG',1,'Imunisasi BCG'),(3,'Polio 1',1,'Imunisasi Polio dosis 1'),(4,'DPT-HB-Hib 1',2,'Imunisasi dasar dosis 1'),(5,'DPT-HB-Hib 2',3,'Imunisasi dasar dosis 2'),(6,'DPT-HB-Hib 3',4,'Imunisasi dasar dosis 3'),(7,'Campak/MR',9,'Imunisasi campak atau MR');
/*!40000 ALTER TABLE `jenis_imunisasi` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `mobile_branding`
--

DROP TABLE IF EXISTS `mobile_branding`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `mobile_branding` (
  `id` tinyint(3) unsigned NOT NULL,
  `logo` mediumblob DEFAULT NULL,
  `mime_type` varchar(16) DEFAULT NULL,
  `revision` char(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  `app_name` varchar(60) NOT NULL DEFAULT 'Smart Posyandu',
  `developed_by` varchar(80) DEFAULT NULL,
  `used_by` varchar(80) DEFAULT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `mobile_branding`
--

LOCK TABLES `mobile_branding` WRITE;
/*!40000 ALTER TABLE `mobile_branding` DISABLE KEYS */;
INSERT INTO `mobile_branding` VALUES (1,NULL,NULL,NULL,'Smart Posyandu',NULL,NULL);
/*!40000 ALTER TABLE `mobile_branding` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `mobile_profile_photos`
--

DROP TABLE IF EXISTS `mobile_profile_photos`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `mobile_profile_photos` (
  `user_id` int(11) NOT NULL,
  `photo` mediumblob NOT NULL,
  `mime_type` varchar(16) NOT NULL,
  `revision` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (`user_id`),
  CONSTRAINT `mobile_profile_photos_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `mobile_profile_photos`
--

LOCK TABLES `mobile_profile_photos` WRITE;
/*!40000 ALTER TABLE `mobile_profile_photos` DISABLE KEYS */;
/*!40000 ALTER TABLE `mobile_profile_photos` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `mobile_sessions`
--

DROP TABLE IF EXISTS `mobile_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `mobile_sessions` (
  `token_hash` char(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  `user_id` int(11) NOT NULL,
  `expires_at` datetime NOT NULL,
  PRIMARY KEY (`token_hash`),
  KEY `user_id` (`user_id`),
  CONSTRAINT `mobile_sessions_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `mobile_sessions`
--

LOCK TABLES `mobile_sessions` WRITE;
/*!40000 ALTER TABLE `mobile_sessions` DISABLE KEYS */;
INSERT INTO `mobile_sessions` VALUES ('58f3fbecdd529edc0533a387c6d68e907966202a2fa0c589178ae11104449671',3,'2026-12-11 02:33:46'),('732ea00737ca20e4b74c5d339de4c29ecd2a34c69142f8ae8466c719dced2fc4',1,'2026-12-11 02:33:45'),('757ca1d48d13eff1c6abdb3815cd283444ccede3147cb6d846ab1e22cc1c8110',6,'2026-12-11 02:33:46');
/*!40000 ALTER TABLE `mobile_sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `pemeriksaan_balita`
--

DROP TABLE IF EXISTS `pemeriksaan_balita`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `pemeriksaan_balita` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `balita_id` int(11) NOT NULL,
  `tanggal_periksa` date NOT NULL,
  `berat_badan` decimal(5,2) NOT NULL,
  `tinggi_badan` decimal(5,2) NOT NULL,
  `lingkar_kepala` decimal(5,2) DEFAULT NULL,
  `status_gizi` enum('Normal','Kurang','Lebih','Risiko Stunting') DEFAULT 'Normal',
  `catatan` text DEFAULT NULL,
  `mobile_request_key` char(64) CHARACTER SET ascii COLLATE ascii_bin DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_mobile_request_key` (`mobile_request_key`),
  KEY `balita_id` (`balita_id`),
  CONSTRAINT `pemeriksaan_balita_ibfk_1` FOREIGN KEY (`balita_id`) REFERENCES `balita` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `pemeriksaan_balita`
--

LOCK TABLES `pemeriksaan_balita` WRITE;
/*!40000 ALTER TABLE `pemeriksaan_balita` DISABLE KEYS */;
INSERT INTO `pemeriksaan_balita` VALUES (1,1,'2025-09-10',9.20,75.00,44.00,'Normal','Kondisi baik',NULL),(2,1,'2025-10-10',9.50,76.50,44.50,'Normal','Perkembangan normal',NULL),(3,1,'2025-11-10',9.70,77.80,45.00,'Normal','Sehat',NULL),(4,2,'2025-09-15',8.60,70.50,43.00,'Normal','Imunisasi dasar lengkap',NULL),(5,2,'2025-10-15',8.90,72.00,43.50,'Normal','Aktif',NULL),(6,3,'2026-05-21',5.80,60.00,40.00,'Normal','ASI eksklusif',NULL),(7,1,'2026-05-10',11.00,84.00,46.00,'Normal','Sehat walafiat',NULL);
/*!40000 ALTER TABLE `pemeriksaan_balita` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `riwayat_imunisasi`
--

DROP TABLE IF EXISTS `riwayat_imunisasi`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `riwayat_imunisasi` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `balita_id` int(11) NOT NULL,
  `jenis_imunisasi_id` int(11) NOT NULL,
  `tanggal_imunisasi` date NOT NULL,
  `status` enum('sudah','belum','terlambat') DEFAULT 'sudah',
  `catatan` text DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `balita_id` (`balita_id`),
  KEY `jenis_imunisasi_id` (`jenis_imunisasi_id`),
  CONSTRAINT `riwayat_imunisasi_ibfk_1` FOREIGN KEY (`balita_id`) REFERENCES `balita` (`id`) ON DELETE CASCADE,
  CONSTRAINT `riwayat_imunisasi_ibfk_2` FOREIGN KEY (`jenis_imunisasi_id`) REFERENCES `jenis_imunisasi` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `riwayat_imunisasi`
--

LOCK TABLES `riwayat_imunisasi` WRITE;
/*!40000 ALTER TABLE `riwayat_imunisasi` DISABLE KEYS */;
/*!40000 ALTER TABLE `riwayat_imunisasi` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `user_balita`
--

DROP TABLE IF EXISTS `user_balita`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `user_balita` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `user_id` int(11) NOT NULL,
  `balita_id` int(11) NOT NULL,
  `hubungan` enum('Ayah','Ibu','Wali') NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_balita_unique` (`user_id`,`balita_id`),
  KEY `user_id` (`user_id`),
  KEY `balita_id` (`balita_id`),
  CONSTRAINT `user_balita_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `user_balita_ibfk_2` FOREIGN KEY (`balita_id`) REFERENCES `balita` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `user_balita`
--

LOCK TABLES `user_balita` WRITE;
/*!40000 ALTER TABLE `user_balita` DISABLE KEYS */;
INSERT INTO `user_balita` VALUES (1,4,1,'Ibu','2026-07-10 12:00:00'),(2,4,2,'Ibu','2026-07-10 12:00:00'),(4,6,3,'Wali','2026-07-10 12:00:00'),(7,5,1,'Ayah','2026-12-11 02:46:45');
/*!40000 ALTER TABLE `user_balita` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!40101 SET character_set_client = utf8 */;
CREATE TABLE `users` (
  `id` int(11) NOT NULL AUTO_INCREMENT,
  `nama` varchar(100) NOT NULL,
  `username` varchar(50) NOT NULL,
  `password` varchar(255) NOT NULL,
  `role` enum('admin','kader','bidan','user') DEFAULT 'kader',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'Administrator Demo','admin','$2y$10$2nsA1XWxFBZT0057y7EIR.sn3BU4VElfJETP/ueANcAwqiBU7a0G6','admin','2026-05-01 14:57:57'),(2,'Petugas Kader','kader','$2y$10$Iff8jOLGjlt3Pk2XUURbiu9iqg/ubXHQCbM0nYemEGgDtr6V6wRZq','kader','2026-05-01 15:29:53'),(3,'Petugas Bidan','bidan','$2y$10$2nsA1XWxFBZT0057y7EIR.sn3BU4VElfJETP/ueANcAwqiBU7a0G6','bidan','2026-06-30 02:40:47'),(4,'Ibu Siti Sintetis','user_ibu','$2y$10$3.IwRLeFsVfWAGJJFn6zDOcAfD2PK0HdZ/B/KJiP5kYYM9un3hbP2','user','2026-07-10 12:00:00'),(5,'Ayah Budi Sintetis','budi','$2y$10$yA1M3VtbjeN5l9w0sSLsj.R5nFM4c.e3cYWLj0XujeCSrJRy4VLRK','user','2026-07-10 12:00:00'),(6,'Wali Sintetis','user_wali','$2y$10$3.IwRLeFsVfWAGJJFn6zDOcAfD2PK0HdZ/B/KJiP5kYYM9un3hbP2','user','2026-07-10 12:00:00');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-11 11:23:29
