#!/usr/bin/env python3
"""Regenerates every .html page and js/cms-fields.js.
Run from anywhere:  python3 tools/build.py
Edit text/layout here, or (for day-to-day wording, numbers and photos) use the Admin > Website content tab."""
import html, json, os
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
esc=lambda s: html.escape(s, quote=False)
U="https://aesempowers.com/wp-content/uploads/"
REMOTE={"logo.png":"2024/05/logo2-01-a.png","service-edtech.png":"2024/05/1-1.png","service-it.png":"2024/05/2-2.png",
"service-events.png":"2024/05/3-1.png","about-community.jpg":"2024/08/KOLORO_1708329601507-1024x1024.jpg",
"venture-1.png":"2024/09/AES-Inspiring-Global-Teachers.png","venture-2.png":"2024/09/AES-Entepreneur.png","venture-3.png":"2024/09/WHH-AES.png",
"venture-4.png":"2024/09/chai-shai.png","venture-5.png":"2024/09/02.png","venture-6.png":"2024/09/05.png"}

# ---------- editable-content registry ----------
FIELDS=[]
def reg(key,label,group,typ,default,hint=""):
    if not any(f["key"]==key for f in FIELDS):
        FIELDS.append(dict(key=key,label=label,group=group,type=typ,default=default,hint=hint))
def T(key,default,label,group,tag="span",cls="",attrs="",typ="text",hint=""):
    reg(key,label,group,typ,default,hint)
    return f'<{tag}{(" class="+chr(34)+cls+chr(34)) if cls else ""} data-cms="{key}"{(" "+attrs) if attrs else ""}>{esc(default)}</{tag}>'
def P(key,paras,label,group,cls="",hint="Separate paragraphs with a blank line."):
    reg(key,label,group,"textarea","\n\n".join(paras),hint)
    return f'<div{(" class="+chr(34)+cls+chr(34)) if cls else ""} data-cms="{key}" data-cms-paras>'+"".join(f"<p>{esc(p)}</p>" for p in paras)+"</div>"
def IMG(key,local,alt,label,group="Logos & photos",lazy=True,cls=""):
    reg(key,label,group,"image",f"assets/images/{local}")
    rem=f' data-remote="{U}{REMOTE[local]}"' if local in REMOTE else ""
    return f'<img{(" class="+chr(34)+cls+chr(34)) if cls else ""} src="assets/images/{local}"{rem} data-cms-img="{key}" alt="{html.escape(alt)}"{" loading=lazy" if lazy else ""}>'
def CARDS(prefix,items,group,show=None,cls="g3",tag="div"):
    out=[]
    for i,(t,x) in enumerate(items,1):
        reg(f"{prefix}_{i}_title",f"Card {i} title",group,"text",t,"Clear the title to hide this card." )
        reg(f"{prefix}_{i}_text",f"Card {i} text",group,"textarea",x)
        if show is None or i<=show:
            out.append(f'<{tag} class="card feat" data-cms-card><h3 data-cms="{prefix}_{i}_title">{esc(t)}</h3><p data-cms="{prefix}_{i}_text">{esc(x)}</p></{tag}>')
    return f'<div class="grid {cls}">'+"".join(out)+'</div>'

NAV=[("index.html","Home"),("about.html","About us"),("education.html","AES Edtech"),("services.html","IT Services"),("aes-ventures.html","Community Clubs"),
("csr.html","CSR"),("updates.html","Updates"),("podcast.html","Podcast"),("contact.html","Contact")]
SOC=[("https://www.instagram.com/teacher_ayeshashaik/","IG","Instagram"),("https://www.facebook.com/ayeshashaik_edtech_services","f","Facebook"),
("https://www.youtube.com/@teacher_ayeshashaik","YT","YouTube"),("https://www.linkedin.com/company/aes-edu-marketing-events-network-fze/","in","LinkedIn")]
G_CONTACT="Contact details"; G_PHOTOS="Logos & photos"; G_HOME="Homepage"; G_NUM="Homepage numbers"

def wa(n):
    key=f"whatsapp_{n}"; d={1:"+971 56 847 1874",2:"+971 56 180 8198"}[n]
    reg(key,f"WhatsApp number {n}",G_CONTACT,"text",d,"Include the country code. Number 1 is also used by the website chat button." if n==1 else "Include the country code.")
    return f'<a href="https://wa.me/{"".join(c for c in d if c.isdigit())}" data-cms="{key}" data-cms-wa>{d}</a>'
def email():
    reg("email","Email address",G_CONTACT,"text","Support@aesempowers.com")
    return '<a href="mailto:Support@aesempowers.com" data-cms="email" data-cms-mail>Support@aesempowers.com</a>'

def head(title,desc,cur):
    menu="".join(f'<li><a href="{h}"{" aria-current=page" if h==cur else ""}>{t}</a></li>' for h,t in NAV)
    soc="".join(f'<a href="{h}" target="_blank" rel="noopener" aria-label="{l}">{s}</a>' for h,s,l in SOC)
    return f'''<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{esc(title)}</title>
<meta name="description" content="{html.escape(desc)}">
<link rel="icon" type="image/png" href="assets/images/favicon-aes.png">
<link rel="stylesheet" href="css/style.css">
</head>
<body>
<a class="skip" href="#content">Skip to main content</a>
<header class="site-header"><div class="container hbar">
<div class="socials">{soc}</div>
<a class="logo" href="index.html" aria-label="Ayesha Shaik - AES home">{IMG("logo_header","logo.png","Ayesha Shaik EdTech Services LLC","Header & footer logo",lazy=False)}</a>
<div class="hcta"><a class="btn" href="contact.html">Contact us</a><button class="burger" aria-label="Menu" aria-expanded="false">&#9776;</button></div>
</div>
<nav class="container mainnav" aria-label="Main"><ul class="menu">{menu}</ul></nav></header>
<main id="content">
'''
def foot():
    links="".join(f'<li><a href="{h}">{t}</a></li>' for h,t in NAV[1:])
    soc=" &nbsp;|&nbsp; ".join(f'<a href="{h}" target="_blank" rel="noopener">{l}</a>' for h,l in [("https://www.facebook.com/share/16YmSFdD3U/","Facebook"),("https://instagram.com/teacher_ayeshashaik?utm_medium=copy_link","Instagram"),("https://www.youtube.com/channel/UCnkhuSrMSFIsZ2wxVodKRpg","YouTube"),("https://www.linkedin.com/company/aes-edu-marketing-events-network-fze/","LinkedIn")])
    about=T("footer_about","AES offers a complete ecosystem of Education, Events, Marketing, Media, Technology, Business Networking and Brand Growth solutions for individuals, entrepreneurs and organisations. At its heart is a strong community platform that connects entrepreneurs, educators, women, families and changemakers through networking, learning, collaboration, recognition and social-impact initiatives.","Footer description","Footer",tag="p",typ="textarea")
    return f'''</main>
<footer class="site-footer"><div class="container">
<div class="fgrid">
<div>{IMG("logo_header","logo.png","Ayesha Shaik EdTech Services LLC","Header & footer logo")}{about}<p>{soc}</p></div>
<div><h4>Our Services</h4><ul>{links}<li><a href="classsy.html">ClassSy platform</a></li></ul></div>
<div><h4>Get in touch</h4><ul>
<li>Email: {email()}</li>
<li>WhatsApp: {wa(1)}</li>
<li>WhatsApp: {wa(2)}</li></ul></div>
</div>
<div class="copy">&copy; 2025 AES Edu Marketing Events Network FZE. <a href="privacy.html">Privacy Policy</a> &middot; <a href="admin.html">Staff login</a> &middot; Original design by <a href="https://avansoar.com" target="_blank" rel="noopener">Avansoar</a>.</div>
</div></footer>
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>
<script src="js/config.js"></script>
<script src="js/cms.js"></script>
<script src="js/leads.js"></script>
<script src="js/main.js"></script>
</body></html>
'''
INTERESTS=["Edtech - book a demo for my child","ClassSy / ExamSy (SaaS platforms)","IT services","Events & marketing","Community clubs / membership","Partnership / sponsorship","Other"]
def lead_form(pre=None):
    opts="".join(f'<option{" selected" if o==pre else ""}>{esc(o)}</option>' for o in INTERESTS)
    return f'''<form data-lead-form novalidate><input name="name" placeholder="Your name" required autocomplete="name"><input name="email" type="email" placeholder="Email" autocomplete="email"><input name="phone" type="tel" placeholder="Phone / WhatsApp" autocomplete="tel"><select name="interest" aria-label="I am interested in"><option value="">I am interested in...</option>{opts}</select><textarea name="message" rows="4" placeholder="How can we help?"></textarea><div class="hp" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div><label class="consent"><input type="checkbox" name="consent" value="1"><span>I agree to AES contacting me about my enquiry and storing my details (see <a href="privacy.html">Privacy Policy</a>).</span></label><button class="btn" type="submit">Send</button><p class="form-msg" role="status"></p></form>'''

def page(fn,title,eyebrow,h1,body,desc=None,group=None):
    slug=fn[:-5].replace("-","_"); group=group or title
    eb=T(f"{slug}_eyebrow",eyebrow,"Page label (small text above title)",group,tag="p",cls="eyebrow")
    h=T(f"{slug}_title",h1,"Page title",group,tag="h1")
    open(fn,"w").write(head(f"{title} | AES Edu Marketing Events Network FZE",desc or h1,fn)+
      f'<div class="page-head"><div class="container">{eb}{h}</div></div>\n<section><div class="container">{body}</div></section>\n'+foot())
def cta(text,pre,label="Talk to us"):
    return f'<div class="cta-box"><div><h3>{text}</h3></div><div class="contact-box">{lead_form(pre)}</div></div>'

# =================== HOME ===================
reviews=[("Ankita Tiwari",5,"AES is truly the best in everything they do! My heartfelt gratitude to Ayesha Sheikh for her incredible contributions to society, especially in supporting homemakers and entrepreneurs. She is a pillar of strength for so many women, empowering them to achieve their dreams. Her dedication and efforts are truly inspiring!"),
("Hiral Agarwal",5,"Thank you AES and team for the platform and opportunity provided. I made so many potential contacts and it also helped us in building brand image. Keep up the good work Ayesha Shaikh and team"),
("Shifnaz Faleel",5,"Brilliant, Empowering, Inspiring"),
("nazia khan",4,"Classes for all subjects & age groups are provided here. u can trust them 100%."),
("Dipti Vankani",5,"AES Edu Marketing Events Network is an amazing platform. Ms Ayesha Shaik, Founder of this amazing platform is so versatile and imparting her knowledge and conducting Phonics workshops and many other Edutainment activities along with Empowerment of Women all around her. Happy to be part of AES. Best wishes for much more success."),
("sunitha nadella",5,"AES is such a wonderful place, Ayesha is a role model for every girl."),
("Kapil",5,"AES is the best place for your child when it comes to providing quality and affordable education under the same roof. I recommend AES for everyone.")]
def rev(n,s,t):
    return f'<article class="review"><header><div class="avatar">{n[0].upper()}</div><div><b>{esc(n)}</b><span class="stars" aria-label="{s} out of 5">{"★"*s}{"☆"*(5-s)}</span></div></header><p>{esc(t)}</p></article>'
def stat(key,val,label):
    reg(key,f"{label} - number",G_NUM,"text",val,"ESTIMATE - replace with the real figure. Use a number with an optional suffix, e.g. 5K+, 120+, 6.")
    import re
    m=re.match(r"^(\d+)(.*)$",val)
    return f'<div class="stat"><strong data-cms="{key}" data-cms-stat data-target="{m.group(1)}" data-suffix="{html.escape(m.group(2))}">{esc(val)}</strong>{T(key+"_label",label,label+" - label",G_NUM,tag="span")}</div>'

H=G_HOME
home=head("Ayesha Shaik | AES Edu Marketing Events Network FZE","AES is a multifaceted firm specializing in education, IT, events, marketing, branding, and networking meets, and manages licensed communities.","index.html")
reg("hero_image","Hero background photo",G_PHOTOS,"image","assets/images/hero.jpg","Wide landscape photo, about 1920 px wide, under 500 KB.")
home+=f'''<section class="hero" data-cms-bg="hero_image"><div class="container">
{T("hero_welcome","WELCOME TO","Hero small heading",H,tag="p",cls="welcome")}
{T("hero_title","AES EDU MARKETING EVENTS NETWORK FZE","Hero main heading",H,tag="h1")}
{T("hero_text","AES is a multifaceted firm specializing in education, IT, events, marketing, branding, and networking meets. Additionally, it manages licensed communities under its wing.","Hero paragraph",H,tag="p",cls="lead",typ="textarea")}
<div class="btn-row"><a class="btn" href="about.html">About us</a><a class="btn light" href="contact.html">Contact us</a></div>
</div></section>
<section><div class="container"><div class="grid g3">
<div class="card">{IMG("svc_edtech_img","service-edtech.png","Edtech Services","Service card 1 image")}<h3>{T("svc1_title","Edtech Services","Service card 1 title",H)}</h3><p>{T("svc1_text","Empowering education through technology-driven solutions.","Service card 1 text",H)}</p><a href="education.html">Explore &rarr;</a></div>
<div class="card">{IMG("svc_it_img","service-it.png","IT Services","Service card 2 image")}<h3>{T("svc2_title","IT Services","Service card 2 title",H)}</h3><p>{T("svc2_text","Enabling seamless operations and innovation through comprehensive IT solutions.","Service card 2 text",H)}</p><a href="services.html">Explore &rarr;</a></div>
<div class="card">{IMG("svc_events_img","service-events.png","Events and Marketing","Service card 3 image")}<h3>{T("svc3_title","Events & Marketing","Service card 3 title",H)}</h3><p>{T("svc3_text","Connecting people, businesses, and ideas for collaborative growth and success.","Service card 3 text",H)}</p><a href="aes-ventures.html">Explore &rarr;</a></div>
</div></div></section>
<section class="alt" id="founder"><div class="container split"><div>
{T("founder_eyebrow","About AES Founder / Director","Founder small heading",H,tag="p",cls="eyebrow")}
{T("founder_name","Ayesha Shaik","Founder name",H,tag="h2")}
{P("founder_bio",["Ayesha Shaik is a UAE-based entrepreneur, educator, community builder and podcaster, and the founder of AES Edu Marketing Events Network FZE.","Her journey began in education, and over the years she has built a growing ecosystem across education, entrepreneurship, events, marketing, media, technology and community development.","Through AES, Ayesha creates platforms that help entrepreneurs, educators, professionals, women, families and communities connect, grow, gain visibility and create meaningful impact.","She is also the host of “Chai Shai with Ayesha,” where she brings forward inspiring stories of entrepreneurs, achievers and changemakers.","Ayesha is deeply committed to education, inclusion, women empowerment and social impact. Her long-term mission, #AESteach1MillionStudents, aims to make learning opportunities accessible to one million students.","Her vision is to build an ecosystem where people learn, businesses grow, communities connect and deserving individuals are recognised."],"Founder biography",H)}
<a class="btn" href="about.html">Discover more</a></div>
<div>{IMG("founder_image","about-community.jpg","AES community","Founder / community photo")}{IMG("logo_aes","aes-logo.png","AES Edu | Marketing | Events | Network by Ayesha Shaik","AES logo (brand)",cls="brandlogo")}</div></div></section>
<section><div class="container">
{T("about_blurb","AES offers comprehensive solutions through free workshops, networking events, and business meetups. We promote growth with specialized programs in phonics, language learning, and IT for both kids and adults. By focusing on academic excellence and life skills, we provide a well-rounded educational experience that supports personal and professional development.","Intro paragraph above ventures",H,tag="p",cls="center-text",typ="textarea")}
<h2 style="text-align:center">{T("ventures_heading","AES VENTURES","Ventures heading",H)}</h2>
<div class="grid ventures">{"".join(IMG(f"venture_{i}",f"venture-{i}.png",a,f"Venture image {i}") for i,a in enumerate(["AES Inspiring Global Teachers","AES Entrepreneur","WHH AES","Chai Shai","AES venture","AES venture"],1))}</div>
<div class="stats">{stat("stat_students","5K+","Trained Students")}{stat("stat_events","100+","Events & Workshops")}{stat("stat_ventures","6","Ventures")}{stat("stat_years","10+","Years of Experience")}</div>
</div></section>
<section class="alt"><div class="container">
{T("platforms_eyebrow","AES technology","Platforms small heading",H,tag="p",cls="eyebrow",)}
<h2>{T("platforms_title","Our platforms","Platforms heading",H)}</h2>
<div class="grid g2">
<div class="card feat prod"><h3>{T("p_classsy_title","ClassSy","ClassSy card title",H)}</h3><p>{T("p_classsy_text","Online teaching platform for teachers, students and parents, with a live smart board, teaching evidence, learning objectives, exams and worksheets that parents can access.","ClassSy card text",H,typ="textarea")}</p><a class="btn sm" href="classsy.html">Explore ClassSy</a></div>
<div class="card feat prod"><h3>{T("p_examsy_title","ExamSy","ExamSy card title",H)}</h3><p>{T("p_examsy_text","Secure online examination platform for schools, universities and corporate clients, with proctoring-ready workflows and instant results.","ExamSy card text",H,typ="textarea")}</p><a class="btn sm" href="services.html#saas">View SaaS platforms</a></div>
</div></div></section>
<section class="csr"><div class="container">
<h2>{T("csr_heading","#AESteach1Millionstudents","CSR heading",H)}</h2>
{P("csr_home_text",["A CSR initiative by AES, this programme aims to empower 1 million children worldwide, including those with special needs (POD) and underprivileged backgrounds, through online and offline classes conducted by appointed tutors of AES.","Our mission is to empower every learner with inclusive, world-class education, because every child deserves a brighter future."],"CSR text",H)}
<a class="btn" href="csr.html">Discover more</a></div></section>
<section class="alt"><div class="container">
<p class="eyebrow" style="text-align:center">Feedback from our members, students, teachers &amp; parents</p>
<h2 style="text-align:center">What they say about us</h2>
<div class="rating"><b>AES Edu Marketing Events Network FZE</b><span class="stars">★★★★★</span><span>14 Google reviews</span>
<a href="https://www.google.com/maps/search/?api=1&amp;query=Google&amp;query_place_id=ChIJBy25Bmjz9T4RNRUjbbPm5u0" target="_blank" rel="noopener">Read on Google</a></div>
<div class="reviews">{"".join(rev(*r) for r in reviews)}</div>
</div></section>
<section id="book"><div class="container split"><div>
<p class="eyebrow">Reservation by phone</p><h2>{T("book_title","Book A Demo Session for your child at AES EdTech","Booking heading",H)}</h2>
<p><b>WhatsApp:</b> {wa(1)} &middot; {wa(2)}</p>
<p><b>Email:</b> {email()}</p></div>
<div class="contact-box"><h3>Get in touch</h3>{lead_form()}</div>
</div></section>
'''+foot()
open("index.html","w").write(home)

# =================== ABOUT ===================
page("about.html","About us","About AES","About AES & Founder Ayesha Shaik",
 f'''<div class="split"><div>{P("about_body",["AES is a multifaceted firm specializing in education, IT, events, marketing, branding, and networking meets. Additionally, it manages licensed communities under its wing.","Ayesha Shaik is a UAE-based entrepreneur, educator, community builder and podcaster, and the founder of AES Edu Marketing Events Network FZE. Her vision is to build an ecosystem where people learn, businesses grow, communities connect and deserving individuals are recognised.","AES offers a complete ecosystem of Education, Events, Marketing, Media, Technology, Business Networking and Brand Growth solutions for individuals, entrepreneurs and organisations.","AES offers comprehensive solutions through free workshops, networking events, and business meetups, with specialized programs in phonics, language learning, and IT for both kids and adults."],"About text","About page")}</div><div>{IMG("founder_image","about-community.jpg","AES community","Founder / community photo")}{IMG("logo_aes","aes-logo.png","AES logo","AES logo (brand)",cls="brandlogo")}</div></div>''')

# =================== EDTECH ===================
CLASSES=[("Phonics for kids","Fun, structured phonics programmes that build early reading, spelling and speaking confidence."),
("Language learning","Spoken English and other languages for children, teens and adults, with plenty of live speaking practice."),
("All subjects, all ages","Live online tuition across school subjects for primary, middle and secondary students."),
("Coding & IT skills","Computer basics, coding and digital skills for children and adults."),
("Exam preparation","Focused revision, practice papers and test-taking strategies to help students perform at their best."),
("Special needs & inclusive learning","Patient, personalised classes for children with special needs, supported through our CSR programme."),
("Life skills & enrichment","Communication, public speaking, creativity and confidence-building programmes."),
("One-to-one & small groups","Choose private tutoring or small-batch classes that fit your child's pace and your schedule."),
("Adult & professional courses","Upskilling for working professionals, entrepreneurs and women returning to learning."),
("Teacher training","Programmes that help educators teach effectively online, including AES Inspiring Global Teachers."),
("Free workshops & demo classes","Free workshops and trial sessions so families can experience AES before committing."),
("Parent support","Regular updates, worksheets and guidance so parents can stay involved in their child's learning.")]
CS=[("Live virtual classroom","Teach live with video, audio, chat and screen sharing in one secure place."),
("Interactive smart board","Write, draw and annotate on a shared digital whiteboard, with board notes saved for revision."),
("Teaching evidence","Automatic attendance, session logs and class recordings give schools and parents proof of every lesson delivered."),
("Learning objectives","Set clear objectives for every lesson and track whether they were achieved."),
("Online exams & quizzes","Create objective (MCQ) and written tests, auto-mark where possible and see results instantly."),
("Worksheets & homework","Assign, collect and review worksheets with teacher feedback."),
("Parent portal","Parents log in to view worksheets, attendance, recordings, results and progress."),
("Teacher & admin dashboards","Timetables, class management and reports for teachers and school leaders."),
("Role-based access","Separate, secure access for students, teachers, parents and administrators.")]
page("education.html","AES Edtech","Education","AES Edtech: Online Classes & Learning Platforms",
 f'''{T("edtech_intro","Empowering education through technology-driven solutions. AES offers live online classes for every age and subject, and builds professional platforms such as ClassSy so that students, teachers and parents learn together.","Introduction","Edtech page",tag="p",cls="center-text",typ="textarea")}
<h2 style="text-align:center">{T("edtech_classes_h","Online classes for every learner","Classes heading","Edtech page")}</h2>
{CARDS("edtech_class",CLASSES,"Edtech page - classes")}
<div class="btn-row" style="justify-content:center"><a class="btn" href="contact.html">Book a free demo session</a></div>
<div class="platform-band"><p class="eyebrow">{T("edtech_plat_eyebrow","Professional platform","Platform small heading","Edtech page")}</p>
<h2>{T("edtech_plat_h","ClassSy: teach and learn online, with evidence","Platform heading","Edtech page")}</h2>
{T("edtech_plat_text","ClassSy lets teachers teach live on a smart board, record proof of teaching, set learning objectives, run exams and share worksheets, while parents can see everything their child is learning.","Platform text","Edtech page",tag="p",typ="textarea")}
{CARDS("classsy_f",CS,"ClassSy page - features",show=6)}
<div class="btn-row"><a class="btn" href="classsy.html">See all ClassSy features</a></div></div>''',
 "Online classes for all ages and subjects, phonics, languages, coding, exam prep, plus the ClassSy online teaching platform.","Edtech page")

# =================== CLASSSY ===================
page("classsy.html","ClassSy","AES platform","ClassSy: Online Teaching Platform for Teachers, Students & Parents",
 f'''{T("classsy_intro","ClassSy is an online classroom platform that lets teachers teach live on an interactive board, keeps evidence of every lesson, runs objective and written exams, and gives parents access to worksheets and progress.","Introduction","ClassSy page",tag="p",cls="center-text",typ="textarea")}
<h2 style="text-align:center">{T("classsy_f_h","Everything for online teaching, in one place","Features heading","ClassSy page")}</h2>
{CARDS("classsy_f",CS,"ClassSy page - features")}
<h2 style="text-align:center;margin-top:56px">{T("classsy_roles_h","Built for everyone in the classroom","Roles heading","ClassSy page")}</h2>
{CARDS("classsy_role",[("For teachers","Plan lessons around objectives, teach on the smart board, assign worksheets and exams, and keep a record of every class."),("For students","Join live classes, revisit recordings and board notes, practise with worksheets and take exams in a safe environment."),("For parents","See attendance, recordings, worksheets, exam results and progress anytime, from your own parent login.")],"ClassSy page - roles")}
{cta("Request a ClassSy demo","ClassSy / ExamSy (SaaS platforms)")}''',
 "ClassSy online teaching platform: live smart board, teaching evidence, learning objectives, exams and worksheets with a parent portal.","ClassSy page")

# =================== IT SERVICES ===================
SAAS=[("ClassSy: online teaching platform","Live classes, smart board, teaching evidence, objectives, exams, worksheets and a parent portal for schools and tutors."),
("ExamSy: secure online examinations","Secure exam delivery for schools, universities and corporate clients, with question banks, scheduling and instant results."),
("Custom SaaS for your business","We design, build and run subscription-based web platforms with logins, multi-tenant accounts, payments and dashboards.")]
IT=[("Custom software development","Tailor-made web and desktop applications built around your processes."),
("SaaS product development","From idea and MVP to launch and scale: multi-tenant, subscription-ready platforms."),
("Website design & development","Fast, mobile-friendly, search-friendly websites and landing pages."),
("Mobile app development","iOS and Android apps for customers, staff, students and parents."),
("E-commerce solutions","Online stores with catalogues, payments, delivery and order management."),
("CRM & lead management","Lead capture, pipelines, follow-ups, WhatsApp and email workflows, and reports."),
("School & education systems","Learning management (LMS), student information, fee, timetable and parent-portal systems."),
("ERP & business automation","Workflow, HR, inventory, invoicing and reporting systems that save time."),
("Cloud hosting & DevOps","AWS cloud set-up, migration, backups, monitoring and secure deployments."),
("AI chatbots & automation","Chatbots, WhatsApp automation and AI assistants for support and sales."),
("Data analytics & dashboards","Turn your data into clear dashboards and decision-ready reports."),
("APIs & integrations","Connect payments, SMS, email, WhatsApp, accounting and other systems."),
("UI/UX & product design","Clean, intuitive interfaces and design systems for web and mobile."),
("Cybersecurity & data protection","Security reviews, access control, encryption and privacy-compliant data handling."),
("IT support & managed services","Helpdesk, device and network support, and ongoing system management."),
("Maintenance & upgrades","Regular updates, bug fixes and improvements so your systems stay reliable."),
("SEO & digital presence","Technical SEO, analytics and tracking set-up to help customers find you.")]
page("services.html","IT Services","Technology","IT Services & SaaS Platforms",
 f'''{T("it_intro","Enabling seamless operations and innovation through comprehensive IT solutions: from SaaS platforms to custom software, cloud, automation and support.","Introduction","IT Services page",tag="p",cls="center-text",typ="textarea")}
<h2 id="saas" style="text-align:center">{T("it_saas_h","SaaS platforms","SaaS heading","IT Services page")}</h2>
{CARDS("it_saas",SAAS,"IT Services page - SaaS")}
<div class="btn-row" style="justify-content:center"><a class="btn" href="classsy.html">Explore ClassSy</a></div>
<h2 style="text-align:center;margin-top:56px">{T("it_services_h","What we can build and run for you","Services heading","IT Services page")}</h2>
{CARDS("it_svc",IT,"IT Services page - services")}
{cta("Tell us about your project","IT services")}''',
 "AES IT services: SaaS platforms, custom software, web and mobile apps, cloud, AI automation, CRM, school systems and IT support.","IT Services page")

# =================== VENTURES / CSR / UPDATES / PODCAST / CONTACT / PRIVACY ===================
page("aes-ventures.html","AES Community Clubs","Ventures","AES Ventures & Community Clubs",
 f'''{T("ventures_intro","AES manages licensed communities that connect entrepreneurs, educators, women, families and changemakers through networking, learning, collaboration and recognition.","Introduction","Ventures page",tag="p",cls="center-text",typ="textarea")}
<div class="grid ventures">{"".join(IMG(f"venture_{i}",f"venture-{i}.png","AES venture",f"Venture image {i}") for i in range(1,7))}</div>''',group="Ventures page")
page("csr.html","CSR","Social impact","#AESteach1Millionstudents",
 P("csr_text",["A CSR initiative by AES, this programme aims to empower 1 million children worldwide, including those with special needs (POD) and underprivileged backgrounds, through online and offline classes conducted by appointed tutors of AES.","Our mission is to empower every learner with inclusive, world-class education, because every child deserves a brighter future."],"CSR text","CSR page")+'<div class="btn-row"><a class="btn" href="contact.html">Support or volunteer</a></div>')
page("updates.html","AES Updates","News","AES Updates",
 T("updates_intro","News, events and announcements from AES.","Introduction","Updates page",tag="p",cls="center-text")+'<div id="posts" class="posts"><p class="muted center-text">No updates yet. Please check back soon.</p></div>',group="Updates page")
page("podcast.html","AES Podcast","Podcast","Chai Shai with Ayesha",
 T("podcast_text","Ayesha Shaik hosts “Chai Shai with Ayesha,” bringing forward inspiring stories of entrepreneurs, achievers and changemakers.","Podcast text","Podcast page",tag="p",typ="textarea")+'<div class="btn-row"><a class="btn" href="https://www.youtube.com/@teacher_ayeshashaik" target="_blank" rel="noopener">Watch on YouTube</a></div>',group="Podcast page")
page("contact.html","Contact","Contact us","Get in touch",
 f'''<div class="split"><div><p><b>Email:</b> {email()}</p><p><b>WhatsApp:</b> {wa(1)} &middot; {wa(2)}</p><p>You can also use the green WhatsApp chat button at the bottom right of any page.</p></div>
<div class="contact-box">{lead_form()}</div></div>''',group="Contact page")
page("privacy.html","Privacy Policy","Legal","Privacy Policy",
 '<p>We collect the details you submit through our forms and chat (name, email, phone, enquiry, and the page or campaign you came from) to respond to your enquiry and manage our relationship with you. Your data is stored securely with our service provider and is only accessed by AES staff. You can ask us to view or delete your data at any time by emailing <a href="mailto:Support@aesempowers.com">Support@aesempowers.com</a>.</p><div class="note"><b>Draft.</b> Have this reviewed against UAE data-protection requirements (PDPL) before launch.</div>',group="Privacy")

# ---------- write registry for the admin ----------
ORDER=["Contact details","Logos & photos","Homepage","Homepage numbers","About page","AES Edtech page","Edtech page","Edtech page - classes","ClassSy page","ClassSy page - features","ClassSy page - roles","IT Services page","IT Services page - SaaS","IT Services page - services","Ventures page","CSR page","Updates page","Podcast page","Contact page","Footer","Privacy"]
FIELDS.sort(key=lambda f:(ORDER.index(f["group"]) if f["group"] in ORDER else 99))
os.makedirs("js",exist_ok=True)
open("js/cms-fields.js","w").write("// GENERATED by tools/build.py - do not edit by hand.\nwindow.AES_FIELDS = "+json.dumps(FIELDS,ensure_ascii=False,indent=1)+";\n")
print("pages ok;",len(FIELDS),"editable fields")
