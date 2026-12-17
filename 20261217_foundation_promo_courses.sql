-- Idempotent seed for promotional foundation courses: Chemistry + Physics, all grades and tracks.
with grades(stage,grade,grade_label) as (
 values ('primary'::public.stage_type,4,'الرابع الابتدائي'),('primary'::public.stage_type,5,'الخامس الابتدائي'),('primary'::public.stage_type,6,'السادس الابتدائي'),('prep'::public.stage_type,1,'الأول الإعدادي'),('prep'::public.stage_type,2,'الثاني الإعدادي'),('prep'::public.stage_type,3,'الثالث الإعدادي')
), tracks(track,track_label) as (values ('general'::public.track_type,'عام'),('languages'::public.track_type,'لغات')),
subjects(title,description,image) as (values ('أساسيات الكيمياء','مدخل مبسط إلى المادة والعناصر والذرات والتفاعلات.','assets/promo-chemistry.webp'),('أساسيات الفيزياء','مقدمة مبسطة إلى الحركة والقوى والطاقة والقياس.','assets/promo-physics.webp'))
insert into public.courses(title,description,price,thumbnail_url,stage,grade,track,status,is_demo)
select s.title || ' - الصف ' || g.grade_label || ' - ' || t.track_label,
 s.description || ' محتوى تمهيدي ترويجي لجميع المراحل الدراسية.',0,s.image,g.stage,g.grade,t.track,'published',true
from grades g cross join tracks t cross join subjects s
where not exists (select 1 from public.courses c where c.stage=g.stage and c.grade=g.grade and c.track=t.track and c.is_demo=true and c.title=s.title || ' - الصف ' || g.grade_label || ' - ' || t.track_label);

with grades(stage,grade,grade_label) as (
 values ('primary'::public.stage_type,4,'الرابع الابتدائي'),('primary'::public.stage_type,5,'الخامس الابتدائي'),('primary'::public.stage_type,6,'السادس الابتدائي'),('prep'::public.stage_type,1,'الأول الإعدادي'),('prep'::public.stage_type,2,'الثاني الإعدادي'),('prep'::public.stage_type,3,'الثالث الإعدادي')
), tracks(track,track_label) as (values ('general'::public.track_type,'عام'),('languages'::public.track_type,'لغات')),
subjects(title,lesson_titles) as (values ('أساسيات الكيمياء',array['ما المادة؟ وحالاتها الأساسية','العناصر والذرات والجزيئات','مدخل إلى التغيرات والتفاعلات الكيميائية']),('أساسيات الفيزياء',array['القياس والكميات الفيزيائية','الحركة والقوى بصورة مبسطة','الطاقة وتحولاتها في حياتنا']))
insert into public.lessons(course_id,title,description,position,is_free_preview)
select c.id,x.lesson_title,'درس تمهيدي ضمن كورس ' || s.title,x.n,(x.n=1)
from public.courses c join grades g on g.stage=c.stage and g.grade=c.grade join tracks t on t.track=c.track
join subjects s on c.title like s.title || ' - الصف ' || g.grade_label || ' - ' || t.track_label
cross join lateral unnest(s.lesson_titles) with ordinality as x(lesson_title,n)
where c.is_demo=true and c.status='published' and not exists (select 1 from public.lessons l where l.course_id=c.id and l.position=x.n);
