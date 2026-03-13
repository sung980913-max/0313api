// --- 1. 테마 및 공통 UI 기능 ---
function toggleTheme() {
    const body = document.body;
    if (body.getAttribute("data-theme") === "dark") {
        body.removeAttribute("data-theme");
        localStorage.setItem("theme", "light");
    } else {
        body.setAttribute("data-theme", "dark");
        localStorage.setItem("theme", "dark");
    }
}
if (localStorage.getItem("theme") === "dark") document.body.setAttribute("data-theme", "dark");

function toggleSearch() {
    const overlay = document.getElementById('searchOverlay');
    if(overlay) {
        overlay.classList.toggle('active');
        if(overlay.classList.contains('active')) document.getElementById('searchInput').focus();
    }
}

function showToast(message) {
    const toast = document.getElementById("toast");
    if(!toast) return;
    toast.innerText = message;
    toast.classList.add("show");
    setTimeout(() => toast.classList.remove("show"), 3000);
}

// --- 2. 장바구니 기능 ---
let cartItems = JSON.parse(localStorage.getItem("bookCart")) || [];
function updateCartCount() { 
    const badge = document.getElementById("cartCount");
    if(badge) badge.innerText = cartItems.length; 
}
updateCartCount();

function addToCart(event, title, price) {
    if(event) event.stopPropagation();
    cartItems.push({ title, price });
    localStorage.setItem("bookCart", JSON.stringify(cartItems));
    updateCartCount();
    showToast(`'${title}' 장바구니 추가 완료`);
}

// --- 3. API 및 데이터 로직 ---
const API_KEY = "cf9989cfd6c1f00cc1e2eedf3b0926fb"; 

// 카카오 API에서 책 정보 가져오기
async function fetchBooksFromAPI(query, size = 20, sort = 'accuracy') {
    // 💡 해결 포인트: URL에서 target=title 제한을 없애서 저자 이름까지 폭넓게 검색되도록 수정!
    const url = `https://dapi.kakao.com/v3/search/book?query=${encodeURIComponent(query)}&size=${size}&sort=${sort}`;
    try {
        const response = await fetch(url, { headers: { Authorization: `KakaoAK ${API_KEY}` } });
        const data = await response.json();
        return data.documents || [];
    } catch (error) {
        console.error("API 로드 에러:", error);
        return [];
    }
}

// 로컬 JSON에서 고화질 이미지 매핑 가져오기
async function getHighResImageFromJSON(apiTitle, apiAuthor) {
    try {
        const response = await fetch('./json/books.json');
        const data = await response.json();
        
        let matchedBook = data.documents.find(book => 
            book.title === apiTitle && (!book.authors || book.authors.includes(apiAuthor))
        );

        if (!matchedBook) {
            const sortedDocs = [...data.documents].sort((a, b) => b.title.length - a.title.length);
            matchedBook = sortedDocs.find(book => apiTitle.includes(book.title) || book.title.includes(apiTitle));
        }

        return matchedBook ? matchedBook.thumbnail : null;
    } catch (error) {
        return null;
    }
}

// 도서 카드 HTML 생성
function createBookCard(book) {
    const salePrice = book.sale_price > 0 ? book.sale_price : book.price;
    const safeTitle = book.title.replace(/'/g, "\\'");
    const author = book.authors[0] || '';
    const imgUrl = book.thumbnail ? book.thumbnail.replace('s=120x174', 's=300x450') : 'https://via.placeholder.com/300x450?text=No+Image';
    const desc = book.contents ? book.contents : '도서 상세 설명이 제공되지 않습니다.';

    return `
        <div class="book-item" onclick="location.href='detail.html?query=${encodeURIComponent(book.title)}&author=${encodeURIComponent(author)}'">
            <div class="book-cover">
                <img src="${imgUrl}" alt="cover" loading="lazy">
            </div>
            <div class="book-info">
                <div class="b-title">${book.title}</div>
                <div class="b-author">${book.authors.join(', ')}</div>
                <div class="b-desc">${desc}</div>
                <button class="hover-cart" onclick="addToCart(event, '${safeTitle}', ${salePrice})">CLICK</button>
            </div>
        </div>
    `;
}

// --- 4. 페이지별 초기화 로직 ---
document.addEventListener('DOMContentLoaded', () => {

    // [A] 메인 페이지 (index.html)
    if (document.getElementById('category-top')) {
        document.getElementById('midBanner').style.display = 'block';

        let mainIdx = 0; const mainSlides = document.querySelectorAll('.hero .slide');
        if (mainSlides.length > 0) setInterval(() => { mainSlides[mainIdx].classList.remove('active'); mainIdx = (mainIdx + 1) % mainSlides.length; mainSlides[mainIdx].classList.add('active'); }, 4000);
        
        let midIdx = 0; const midSlides = document.querySelectorAll('.mid-slide');
        if (midSlides.length > 0) setInterval(() => { midSlides[midIdx].classList.remove('active'); midIdx = (midIdx + 1) % midSlides.length; midSlides[midIdx].classList.add('active'); }, 4000);

        async function initIndex() {
            const queries = [{ title: '예술/대중문화 베스트', query: '대중음악', size: 5 }, { title: '톨스토이 기획전', query: '톨스토이', size: 5 }, { title: '에디터스 종합 베스트셀러', query: '소설', size: 20 }];
            for (let i = 0; i < queries.length; i++) {
                const books = await fetchBooksFromAPI(queries[i].query, queries[i].size);
                let html = books.map(book => createBookCard(book)).join('');
                
                const sectionHTML = `<section><div class="sec-title"><h3>${queries[i].title}</h3><a href="list.html?category=editorial">VIEW ALL</a></div><div class="book-list">${html}</div></section>`;
                if (i < 2) document.getElementById('category-top').innerHTML += sectionHTML;
                else document.getElementById('category-bottom').innerHTML += sectionHTML;
            }
        }
        initIndex();
    }

    // [B] 서브 리스트 페이지 (list.html)
    else if (document.getElementById('list-container')) {
        async function loadCategoryBooks() {
            // 💡 여기 있던 오타도 수정완료! (newSearchParams -> new URLSearchParams)
            const category = new URLSearchParams(window.location.search).get('category');
            let query = '베스트셀러';
            let sortOption = 'accuracy';
            
            if (category === 'editorial') { document.getElementById('pageTitle').innerText = '에디토리얼'; document.getElementById('nav-editorial').classList.add('active'); query = '에세이'; } 
            else if (category === 'new') { document.getElementById('pageTitle').innerText = '새로 들어온 책'; document.getElementById('nav-new').classList.add('active'); query = '소설'; sortOption = 'latest'; } 
            else if (category === 'domestic') { document.getElementById('pageTitle').innerText = '국내도서'; document.getElementById('nav-domestic').classList.add('active'); query = '한국 문학'; }
            else if (category === 'search') {
                const searchQuery = new URLSearchParams(window.location.search).get('query');
                document.getElementById('pageTitle').innerText = `'${searchQuery}' 검색 결과`;
                query = searchQuery;
            }
            
            const books = await fetchBooksFromAPI(query, 20, sortOption);
            if (books.length === 0) { document.getElementById('list-container').innerHTML = `<div id="loading">도서를 찾을 수 없습니다.</div>`; return; }
            document.getElementById('list-container').innerHTML = books.map(book => createBookCard(book)).join('');
        }
        loadCategoryBooks();
    }

    // [C] 상세 페이지 (detail.html)
    else if (document.getElementById('detail-container')) {
        async function loadDetail() {
            const query = new URLSearchParams(window.location.search).get('query');
            const author = new URLSearchParams(window.location.search).get('author') || '';
            
            // "대중음악 장명재" 로 API 검색 (이제 잘 찾아냅니다!)
            const searchKeyword = author ? `${query} ${author}` : query;
            const books = await fetchBooksFromAPI(searchKeyword, 5); 
            
            // 가져온 결과 중 저자가 일치하는 걸 정확히 골라냅니다.
            let book = books[0];
            if (author && books.length > 0) {
                const exactlyMatched = books.find(b => b.authors && b.authors.includes(author));
                if (exactlyMatched) book = exactlyMatched;
            }
            
            if(!book) { document.getElementById('detail-container').innerHTML = `<div id="loading">도서 정보를 찾을 수 없습니다.</div>`; return; }
            
            let imgUrl = book.thumbnail ? book.thumbnail.replace('s=120x174', 's=300x450') : 'https://via.placeholder.com/300x450?text=No+Image';
            
            // JSON에서 찾을 때 제목과 저자를 둘 다 던져줌
            const localHighResImg = await getHighResImageFromJSON(book.title, author);
            if (localHighResImg) imgUrl = localHighResImg; 
            
            const salePrice = book.sale_price > 0 ? book.sale_price : book.price;
            document.getElementById('detail-container').innerHTML = `
                <div class="detail-img"><img src="${imgUrl}" alt="표지"></div>
                <div class="detail-info">
                    <h2 class="detail-title">${book.title}</h2>
                    <div class="detail-author">${book.authors.join(', ')} 지음</div>
                    <div class="meta-info"><span>출판사 : ${book.publisher}</span></div>
                    <div class="price-wrap"><span class="label">판매가</span><span class="price">₩${salePrice.toLocaleString()}</span></div>
                    <div class="btn-group">
                        <button class="btn btn-cart" onclick="addToCart(event, '${book.title.replace(/'/g, "\\'")}', ${salePrice})">장바구니 담기</button>
                    </div>
                    <div class="book-desc"><h4>책 소개</h4><p>${book.contents}</p></div>
                </div>`;
        }
        loadDetail();
    }
});

function performSearch() {
    const query = document.getElementById('searchInput').value.trim();
    if (!query) return;
    window.location.href = `list.html?category=search&query=${encodeURIComponent(query)}`;
}
function handleEnter(e) { if (e.key === 'Enter') performSearch(); }