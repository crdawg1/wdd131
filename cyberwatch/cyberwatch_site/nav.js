// Opens and closes the menu on small screens.

const toggle = document.querySelector(".menu-toggle");
const menu = document.querySelector("#site-nav");

if (toggle && menu) {
  toggle.addEventListener("click", () => {
    const isOpen = menu.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });
}
