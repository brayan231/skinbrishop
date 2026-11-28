/* SKINBRI SHOP - BLOG.JS */
document.addEventListener("DOMContentLoaded",()=>{
"use strict";

/* UTILIDADES */
const $=(s,p=document)=>p.querySelector(s);
const $$=(s,p=document)=>[...p.querySelectorAll(s)];
const normalize=s=>String(s||"").toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();

/* CATÁLOGO: BÚSQUEDA, FILTROS Y ORDEN */
const grid=$("#bl-grid");
if(grid){
    const cards=$$(".bl-card",grid);
    const search=$("#bl-search");
    const sort=$("#bl-sort");
    const count=$("#bl-count");
    const empty=$("#bl-empty");
    const reset=$("#bl-reset");
    const filters=$$(".bl-chip[data-filter]");
    let category="Todos";

    function update(){
        const term=normalize(search?.value);
        let visible=0;

        cards.forEach(card=>{
            const cardCategory=card.dataset.cat||"";
            const matchesCategory=category==="Todos"||normalize(cardCategory)===normalize(category);
            const matchesSearch=normalize(card.textContent).includes(term);
            card.hidden=!(matchesCategory&&matchesSearch);
            if(!card.hidden)visible++;
        });

        if(count)count.textContent=`${visible} ${visible===1?"ARTÍCULO ENCONTRADO":"ARTÍCULOS ENCONTRADOS"}`;
        if(empty)empty.hidden=visible!==0;
        grid.hidden=visible===0;
    }

    function sortCards(){
        const mode=sort?.value||"newest";

        cards.sort((a,b)=>{
            if(mode==="newest")return (b.dataset.date||"").localeCompare(a.dataset.date||"");
            if(mode==="oldest")return (a.dataset.date||"").localeCompare(b.dataset.date||"");

            const x=$("h3",a)?.textContent.trim()||"";
            const y=$("h3",b)?.textContent.trim()||"";
            return mode==="za"?y.localeCompare(x,"es"):x.localeCompare(y,"es");
        });

        cards.forEach(card=>grid.appendChild(card));
        update();
    }

    filters.forEach(button=>{
        button.addEventListener("click",()=>{
            category=button.dataset.filter||"Todos";

            filters.forEach(item=>{
                const active=item===button;
                item.classList.toggle("active",active);
                item.setAttribute("aria-pressed",String(active));
            });

            update();
        });
    });

    search?.addEventListener("input",update);
    sort?.addEventListener("change",sortCards);

    reset?.addEventListener("click",()=>{
        category="Todos";
        if(search)search.value="";
        if(sort)sort.value="newest";

        filters.forEach(item=>{
            const active=item.dataset.filter==="Todos";
            item.classList.toggle("active",active);
            item.setAttribute("aria-pressed",String(active));
        });

        sortCards();
        $("#articulos")?.scrollIntoView({behavior:"smooth"});
    });

    sortCards();
}

/* COMPARTIR ARTÍCULOS */
$$(".bl-share-button[data-share]").forEach(button=>{
    button.addEventListener("click",async()=>{
        const data={
            title:document.title,
            text:"Te comparto este artículo de SkinBri Shop.",
            url:location.href
        };

        try{
            if(navigator.share){
                await navigator.share(data);
            }else{
                await navigator.clipboard.writeText(location.href);
                button.textContent="¡Enlace copiado!";
                setTimeout(()=>button.textContent="Compartir artículo",2500);
            }
        }catch(error){
            if(error.name!=="AbortError"){
                window.prompt("Copia el enlace del artículo:",location.href);
            }
        }
    });
});

/* BOTÓN VOLVER ARRIBA: TODAS LAS PÁGINAS */
if(!$("#bl-back-to-top")){
    const top=document.createElement("button");
    top.id="bl-back-to-top";
    top.type="button";
    top.textContent="↑";
    top.setAttribute("aria-label","Volver arriba");
    top.title="Volver arriba";

    Object.assign(top.style,{
        position:"fixed",
        right:"22px",
        bottom:"22px",
        width:"48px",
        height:"48px",
        border:"none",
        borderRadius:"50%",
        background:"#d94b83",
        color:"#fff",
        fontSize:"27px",
        fontWeight:"bold",
        cursor:"pointer",
        zIndex:"99999",
        display:"none",
        alignItems:"center",
        justifyContent:"center",
        boxShadow:"0 4px 14px rgba(0,0,0,.2)",
        transition:"opacity .2s,transform .2s"
    });

    document.body.appendChild(top);

    function toggleTop(){
        top.style.display=window.scrollY>300?"flex":"none";
    }

    window.addEventListener("scroll",toggleTop,{passive:true});
    toggleTop();

    top.addEventListener("click",()=>{
        window.scrollTo({top:0,behavior:"smooth"});
    });
}

/* IMÁGENES CON ERROR */
$$(".bl-card img,.bl-article-hero-image img,.bl-cover img").forEach(img=>{
    img.addEventListener("error",()=>{
        img.style.display="none";
        img.parentElement?.classList.add("bl-image-fallback");
    },{once:true});
});

});