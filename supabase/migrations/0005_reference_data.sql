-- ============================================================================
-- 0005 — Algerian reference data (58 wilayas, subjects, school levels)
-- ============================================================================

insert into public.wilayas (code, name_ar, name_fr) values
 (1,'أدرار','Adrar'),(2,'الشلف','Chlef'),(3,'الأغواط','Laghouat'),(4,'أم البواقي','Oum El Bouaghi'),
 (5,'باتنة','Batna'),(6,'بجاية','Béjaïa'),(7,'بسكرة','Biskra'),(8,'بشار','Béchar'),
 (9,'البليدة','Blida'),(10,'البويرة','Bouira'),(11,'تمنراست','Tamanrasset'),(12,'تبسة','Tébessa'),
 (13,'تلمسان','Tlemcen'),(14,'تيارت','Tiaret'),(15,'تيزي وزو','Tizi Ouzou'),(16,'الجزائر','Alger'),
 (17,'الجلفة','Djelfa'),(18,'جيجل','Jijel'),(19,'سطيف','Sétif'),(20,'سعيدة','Saïda'),
 (21,'سكيكدة','Skikda'),(22,'سيدي بلعباس','Sidi Bel Abbès'),(23,'عنابة','Annaba'),(24,'قالمة','Guelma'),
 (25,'قسنطينة','Constantine'),(26,'المدية','Médéa'),(27,'مستغانم','Mostaganem'),(28,'المسيلة','M''Sila'),
 (29,'معسكر','Mascara'),(30,'ورقلة','Ouargla'),(31,'وهران','Oran'),(32,'البيض','El Bayadh'),
 (33,'إليزي','Illizi'),(34,'برج بوعريريج','Bordj Bou Arréridj'),(35,'بومرداس','Boumerdès'),(36,'الطارف','El Tarf'),
 (37,'تندوف','Tindouf'),(38,'تيسمسيلت','Tissemsilt'),(39,'الوادي','El Oued'),(40,'خنشلة','Khenchela'),
 (41,'سوق أهراس','Souk Ahras'),(42,'تيبازة','Tipaza'),(43,'ميلة','Mila'),(44,'عين الدفلى','Aïn Defla'),
 (45,'النعامة','Naâma'),(46,'عين تموشنت','Aïn Témouchent'),(47,'غرداية','Ghardaïa'),(48,'غليزان','Relizane'),
 (49,'تيميمون','Timimoun'),(50,'برج باجي مختار','Bordj Badji Mokhtar'),(51,'أولاد جلال','Ouled Djellal'),
 (52,'بني عباس','Béni Abbès'),(53,'عين صالح','In Salah'),(54,'عين قزام','In Guezzam'),
 (55,'تقرت','Touggourt'),(56,'جانت','Djanet'),(57,'المغير','El M''Ghair'),(58,'المنيعة','El Meniaa')
on conflict (code) do nothing;

insert into public.subjects_ref (slug, name_ar, name_fr) values
 ('math','الرياضيات','Mathématiques'),
 ('physics','الفيزياء','Physique'),
 ('science','علوم الطبيعة والحياة','Sciences naturelles'),
 ('arabic','اللغة العربية','Langue arabe'),
 ('french','اللغة الفرنسية','Français'),
 ('english','اللغة الإنجليزية','Anglais'),
 ('history-geo','التاريخ والجغرافيا','Histoire-Géographie'),
 ('islamic','العلوم الإسلامية','Sciences islamiques'),
 ('philosophy','الفلسفة','Philosophie'),
 ('accounting','التسيير والمحاسبة','Gestion et comptabilité'),
 ('informatics','الإعلام الآلي','Informatique'),
 ('german','اللغة الألمانية','Allemand'),
 ('spanish','اللغة الإسبانية','Espagnol'),
 ('tech','الهندسة والتكنولوجيا','Technologie')
on conflict (slug) do nothing;

insert into public.levels_ref (slug, name_ar, name_fr, stage) values
 ('primary-1','السنة الأولى ابتدائي','1re année primaire','primary'),
 ('primary-2','السنة الثانية ابتدائي','2e année primaire','primary'),
 ('primary-3','السنة الثالثة ابتدائي','3e année primaire','primary'),
 ('primary-4','السنة الرابعة ابتدائي','4e année primaire','primary'),
 ('primary-5','السنة الخامسة ابتدائي','5e année primaire','primary'),
 ('middle-1','السنة الأولى متوسط','1re année moyenne','middle'),
 ('middle-2','السنة الثانية متوسط','2e année moyenne','middle'),
 ('middle-3','السنة الثالثة متوسط','3e année moyenne','middle'),
 ('middle-4','السنة الرابعة متوسط (BEM)','4e année moyenne (BEM)','middle'),
 ('secondary-1','السنة الأولى ثانوي','1re année secondaire','secondary'),
 ('secondary-2','السنة الثانية ثانوي','2e année secondaire','secondary'),
 ('secondary-3','السنة الثالثة ثانوي (BAC)','3e année secondaire (BAC)','secondary'),
 ('university','جامعي','Universitaire','higher')
on conflict (slug) do nothing;
