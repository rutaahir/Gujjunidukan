USE `nexora_marketplace`;

-- Seed Categories
INSERT INTO `categories` (`id`, `name`, `slug`, `image`, `commission_rate`, `display_order`) VALUES
('fashion', 'Fashion & Couture', 'fashion', '/src/assets/banner-fashion.jpg', 12.00, 1),
('electronics', 'Electronics & Audio', 'electronics', '/src/assets/banner-phone.jpg', 7.00, 2),
('home', 'Home & Living', 'home', '/src/assets/banner-living.jpg', 10.00, 3),
('beauty', 'Beauty & Fragrance', 'beauty', '/src/assets/p/beauty.jpg', 10.00, 4),
('sports', 'Sports & Performance', 'sports', '/src/assets/p/sneaker.jpg', 8.00, 5),
('toys', 'Toys & Collectibles', 'toys', '/src/assets/p/teddy.jpg', 10.00, 6),
('books', 'Books & Editions', 'books', '/src/assets/p/books.jpg', 5.00, 7)
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- Seed Vendors
INSERT INTO `vendors` (`id`, `name`, `slug`, `tagline`, `story`, `cover_image`, `city`, `rating`, `followers_count`, `is_official`, `is_verified`, `commission_rate`, `status`) VALUES
('nexora', 'Nexora Atelier', 'nexora-atelier', 'In-house luxury essentials', 'Curated directly by Nexora stylists across Milan, Tokyo and Mumbai.', '/src/assets/hero.jpg', 'Mumbai', 4.9, 142000, 1, 1, 0.00, 'approved'),
('aurum-tech', 'Aurum Soundworks', 'aurum-soundworks', 'Acoustic perfection in matte metals', 'Engineered in Bengaluru by acoustic architects obsessed with soundstage clarity.', '/src/assets/banner-phone.jpg', 'Bengaluru', 4.8, 86400, 0, 1, 8.00, 'approved'),
('maison-elle', 'Maison Elle', 'maison-elle', 'Hand-stitched Tuscan calfskin', 'Small-batch leather goods handcrafted by multi-generational artisans in Florence.', '/src/assets/banner-fashion.jpg', 'Florence', 4.9, 118000, 0, 1, 15.00, 'approved'),
('lumen-living', 'Lumen Design Lab', 'lumen-design-lab', 'Nordic lighting and minimalist form', 'Crafting architectural lighting using spun brass, recycled glass and warm dim LEDs.', '/src/assets/banner-living.jpg', 'Copenhagen', 4.7, 54200, 0, 1, 10.00, 'approved'),
('glow-lab', 'Glow Botanical', 'glow-botanical', 'Cold-pressed bioactive skincare', 'Potent formulations combining Himalayan flora with clinically proven peptides.', '/src/assets/p/beauty.jpg', 'Dehradun', 4.8, 73100, 0, 1, 10.00, 'approved'),
('strata-footwear', 'Strata Performance', 'strata-performance', 'Carbon-plated marathon silhouettes', 'Bespoke running architecture tuned for elite athletes and marathon records.', '/src/assets/p/sneaker.jpg', 'Portland', 4.6, 42900, 0, 1, 10.00, 'approved')
ON DUPLICATE KEY UPDATE `name` = VALUES(`name`);

-- Seed Coupons
INSERT INTO `coupons` (`code`, `pct`, `min_spend`, `label`, `is_active`) VALUES
('NEXORA10', 10, 0.00, '10% off your entire order', 1),
('LUXE20', 20, 20000.00, '20% off luxury orders above ₹20,000', 1)
ON DUPLICATE KEY UPDATE `pct` = VALUES(`pct`);

-- Seed Demo User
INSERT INTO `users` (`id`, `email`, `phone`, `password_hash`, `full_name`, `role`, `tier`, `points`, `status`) VALUES
('usr_demo_01', 'harshil@example.com', '9876543210', '$2b$10$demo_hash_placeholder', 'Shah Harshil', 'customer', 'Gold', 2480, 'active')
ON DUPLICATE KEY UPDATE `full_name` = VALUES(`full_name`);

-- Seed User Address
INSERT INTO `user_addresses` (`id`, `user_id`, `recipient_name`, `phone`, `street_address`, `city`, `state`, `postal_code`, `is_default`, `address_type`) VALUES
('addr_demo_01', 'usr_demo_01', 'Shah Harshil', '9876543210', '12, Satellite Road', 'Ahmedabad', 'Gujarat', '380015', 1, 'Home')
ON DUPLICATE KEY UPDATE `street_address` = VALUES(`street_address`);
