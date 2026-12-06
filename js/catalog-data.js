/*
 * Moni Natural — original product catalog (snapshot of the hardcoded arrays
 * that used to live in index.html).
 *
 * It is used for two things only:
 *   1. The source for the one-time Supabase migration (tools/generate-seed.mjs
 *      turns it into supabase/02_seed_products.sql).
 *   2. A fallback so the shop still shows products while Supabase has not been
 *      configured yet (config.js empty).
 * Once Supabase is configured, the live database is the source of truth and
 * this file is NOT used for display.
 *
 * Only change vs. the original: "Collection.jpeg" -> "collection.jpeg"
 * (the real file name is lower-case; GitHub Pages is case-sensitive).
 */
(function () {
        const skinSubcategories = [{
            name: "For Your Skin", description: "skin care family", img: "skinn.jpeg", products:
                [{ name: "سيرم الهيالورونيك والنيسانيميد للبشرة الحساسة والجافة", img: "serum3.jpeg", contain: true, sizes: [{ label: "50 مل", price: 170 }], },
                { name: "سيرم غني بالسالسيلك اسيد والنياسيناميد والهيالورونيك اسيد، مناسب للبشرة الدهنية ويساعد على ترطيبها وتنقيتها.", img: "serum1.jpeg", contain: true, sizes: [{ label: "50 مل", price: 180 }], },
                { name: "سيرم الهيالورونيك اسيد لكل انواع البشرة", img: "serum2.jpeg", contain: true, sizes: [{ label: "50 مل", price: 150 }, { label: "125 مل", price: 300 }], },
                { name: "غسول للبشرة الحساسة والجافة غني ببروتين اللبن والبانثينول مع الهيالورونيك اسيد والنياسيناميد، يساعد على ترطيب وتهدئة البشرة.", img: "wash1.jpeg", contain: true, sizes: [{ label: "200 مل", price: 200 }], },
                { name: "غسول بحمض السالسيلك والنياسيناميد للبشرة الدهنية والمختلطة، ينظم إفراز الدهون وينظف المسام بعمق بالاضافة لاحتوائه على نسبة من زيت اللافندر لمحاربة البكتيريا المسببة للحبوب وحماية البشرة", img: "wash2.jpeg", contain: true, sizes: [{ label: "200 مل", price: 200 }], },
                { name: "غسول للبشرة الدهنية والمختلطة الحتوية على الحبوب ، يحتوي على حمض السالسيلك مع زيت شجرة الشاي والنعناع لتهدئة البشرة وتنقية المسام.", img: "wash3.jpeg", contain: true, sizes: [{ label: "200 مل", price: 200 }], },
                { name: "كريم البشرة لكل انواع البشرة غني بالهيالورونيك اسيد و النيسانيميد وزيت اللوز الحلو وجوز الهند و فيتامين E\n والبانثينول", img: "hand3.jpeg", contain: true, sizes: [{ label: "65 مل", price: 65 }, { label: "150 مل", price: 110 }], },
                { name: "كريم لليدين غني بزيت جوز الهند وفيتامين \nE والبانثينول والجلسرين، يساعد على ترطيب اليدين بعمق ويعيد لهما النعومة.", img: "hand1.jpeg", contain: true, sizes: [{ label: "65 مل", price: 45 }, { label: "150 مل", price: 75 }], },
                { name: "بادي لوشن وكريم ايدين برائحة التوت", img: "hand2.jpeg", contain: true, sizes: [{ label: "120 مل", price: 60 }, { label: "250 مل", price: 95 }], }]
        }];

        const hairSubcategories = [{
            name: "مجموعة العناية بالشعر برائحة الفراولة", description: "شامبوهات وبلسمات برائحة الفراولة + حمامات كريم للعناية العميقة\nتركيبة طبيعية غنية بخلاصة الصبار وفيتامين E", img: "collection.jpeg", products:
                [{ name: "شامبو موني برائحة الفراولة غني بخلاصة الصبار وفيتامين E", img: "sampoosrawberry.jpeg", sizes: [{ label: "1 لتر", price: 145 }, { label: "500 مل", price: 90 }] },
                { name: "بلسم غني بزيت الأرجان وجوز الهند والجوجوبا وزبدة الشيا لإعطاء شعرك النعومة والترطيب، مدعوم بفيتامين E", img: "conditioner.jpeg", sizes: [{ label: "1 لتر", price: 145 }, { label: "500 مل", price: 90 }] },
                { name: "حمام كريم موني برائحة الفراولة غني بزبدة الشيا وزيت الارجان وزيت جوز الهند وخلاصة الصبار", img: "hairmask.jpeg", sizes: [{ label: "500 جم", price: 145 }, { label: "250 جم", price: 90 }] },
                { name: "ليف ان برائحة الفراولة غني بزيت الأرغان والجوجوبا وجوز الهند", img: "leavein.jpeg", sizes: [{ label: "500 مل", price: 110 }] }]
        }, {
            name: "مجموعة العناية بالشعر برائحة جوز الهند", description: "شامبوهات وبلسمات برائحة جوز الهند + حمامات كريم للعناية العميقة\nتركيبة طبيعية غنية بخلاصة الصبار وفيتامين E", img: "coconuts.jpeg", products: [{ name: "شامبو موني برائحة جوز الهند غني بخلاصة الصبار وفيتامين E", img: "coconut1.jpeg", sizes: [{ label: "1 لتر", price: 145 }, { label: "500 مل", price: 90 }] },
            { name: "بلسم غني بزيت الأرجان وجوز الهند والجوجوبا وزبدة الشيا لإعطاء شعرك النعومة والترطيب، مدعوم بفيتامين E", img: "conditioner.jpeg", sizes: [{ label: "1 لتر", price: 145 }, { label: "500 مل", price: 90 }] },
            { name: "حمام كريم موني برائحة جوز الهند غني بزبدة الشيا وزيت الارجان وزيت جوز الهند وخلاصة الصبار", img: "coconut3.jpeg", sizes: [{ label: "500 جم", price: 145 }, { label: "250 جم", price: 90 }] }]
        }, {
            name: "سيروم الشعر", description: "تركيبة خفيفة تغذي الشعر وتحميه من التقصف والهيشان", img: "serumm.jpeg", products:
                [{ name: "سيروم للشعر\n بفيتامين \u200EE", img: "serumm.jpeg", sizes: [{ label: "125 مل", price: 300 }, { label: "50 مل", price: 150 }] }]
        }, {
            name: "مجموعة الشعر التالف المجهد", description: "مجموعة مصممة خصيصًا لإصلاح الشعر التالف وتستعيد نعومته", img: "samp.jpeg", products:
                [{ name: "شامبو سالفيت فري غني ببروتين القمح وزيت الأرغان", img: "mask1.jpeg", sizes: [{ label: "500 مل", price: 235 }, { label: "250 مل", price: 135 }] },
                { name: "شامبو سالفيت فري برائحة الياسمين بخلاصة فيتامين E", img: "mask2.jpeg", sizes: [{ label: "500 مل", price: 235 }, { label: "250 مل", price: 135 }] },
                { name: "حمام كريم غني ببروتين القمح وزيت النخاع وزيت الأرغان وزيت الزيتون وزيت ديل الحصان وزيت الروزميري وبانثينول", img: "mask3.jpeg", sizes: [{ label: "500 جم", price: 250 }, { label: "250 جم", price: 150 }, { label: "150 جم", price: 100 }] }]
        },
        {
            name: "Moni Anti-Dandruff Shampoo", description: "شامبو موني ضد القشرة غني بزيت النعناع و زيت شجرة الشاي والمواد الفعالة للقضاء على القشرة", img: "sulfatte.jpeg", products:
                [{ name: "شامبو موني ضد القشرة", img: "sulfatte.jpeg", sizes: [{ label: "250 مل", price: 145 }, { label: "120 مل", price: 90 }] }]
        }]
        const bodySubcategories = [{
            name: "Shower Gel Moni", description: "🌸 Moni Shower Gel 🌸\nلمسة انتعاش تدوم\nنعومة وانتعاش في كل شاور", img: "showergel.jpeg", products:
                [{ name: "برائحة الفراولة", price: 85, img: "strawberry.jpeg", contain: true }, { name: "برائحة العود", price: 85, img: "3od.jpeg", contain: true },
                { name: "برائحة التوت", price: 85, img: "berry.jpeg", contain: true }, { name: "برائحة جوز الهند", price: 85, img: "coconut.jpeg", contain: true },
                { name: "برائحة الياسمين", price: 85, img: "jasmen.jpeg", contain: true }]
        }, { name: "Moni Roll-on", description: "Natural Ingredients ☘️\nمزيل عرق رول اون موني\nمكونات طبيعية\nغنية بزيت السمسم وخلاصة الصبار", img: "deodrants.jpeg", products: [{ name: "مزيل عرق فانيلا كوكونت 70 مل", price: 60, img: "deovanillacoconut.jpeg", contain: true }, { name: "مزيل عرق فيكتوريا سيكريت", price: 60, img: "victoriasecret.jpeg", contain: true }, { name: "مزيل عرق فراولة", price: 60, img: "deostrawberry.jpeg", contain: true }, { name: "pink sugar مزيل عرق", price: 60, img: "pinksugar.jpeg", contain: true }, { name: "مزيل عرق هوجو", price: 60, img: "hugo.jpeg", contain: true }, { name: "مزيل عرق برائحة الوان ميلون", price: 60, img: "melon.jpeg", contain: true }] },
        { name: "Body Splash", description: "ريحة ثابتة وانتعاش يفضل معاكي طول اليوم", img: "splash.jpeg", products: [{ name: "بادي سبلاش بينك شوجر", img: "pink.jpeg", sizes: [{ label: "250 مل", price: 110 }, { label: "120 مل", price: 75 }, { label: "70 مل", price: 50 }] }, { name: "بادي سبلاش فيكتوريا سيكريت", img: "bodysplashvectoria.jpeg", sizes: [{ label: "250 مل", price: 110 }, { label: "120 مل", price: 75 }, { label: "70 مل", price: 50 }] }, { name: "بادي سبلاش برائحة الياسمين", img: "jasmine.jpeg", sizes: [{ label: "250 مل", price: 110 }, { label: "120 مل", price: 75 }, { label: "70 مل", price: 50 }] }, { name: "بادي سبلاش سكسي ليدي", img: "sexylady.jpeg", sizes: [{ label: "250 مل", price: 110 }, { label: "120 مل", price: 75 }, { label: "70 مل", price: 50 }] }] }];
        const babyProducts =
            [{ name: "Ninosan Disaper Cream\nكريمٍ حفاض غني ب بروتين اللبن وخلاصة الكاموميل لبشرة صحية لطفلك", discription: "ك", img: "ninosan.jpeg", sizes: [{ label: "100 مل", price: 60 }] }];

        const bestSellers =
            [{ name: "مجموعة البشرة الحساسة الغسول والسيروم", price: 370, img: "dandrufpackage.jpeg" },
            { name: "مجموعة الشعر الجاف والمجهد\nحمام الكريم بالنخاع وبروتين القمح\nوشامبو سالفيت فري بخلاصة الصبار والبانثينول وزيت الارجان ", price: 370, img: "samp.jpeg" },
            { name: "وزيت الارجان للشعر E سيروم فيتامين", img: "serume.jpeg", sizes: [{ label: "125 مل", price: 300 }, { label: "50 مل", price: 150 }] },
            { name: "شامبو موني ضد القشرة بزيت شجرة الشاي والنعناع", price: 30, img: "anti.jpeg", sizes: [{ label: "120 مل", price: 90 }, { label: "250 مل", price: 145 }] },
            { name: "كريم البشرة الغني بالهيالورنيك والنياسنميد ومرطبات غنية لبشرتك", img: "nia.jpeg", sizes: [{ label: "65 مل", price: 65 }, { label: "150 مل", price: 110 }] }];

    window.MONI_LEGACY_CATALOG = { skinSubcategories, hairSubcategories, bodySubcategories, babyProducts, bestSellers };
})();
