// src/components/Footer.js
import React, { useLayoutEffect } from 'react';
import '../CSS/Footer.css';

const Footer = () => {
  useLayoutEffect(() => {
    const el = document.getElementById('site-footer');
    const setFooterHeight = () => {
      const h = el?.offsetHeight || 0;
      document.documentElement.style.setProperty('--footer-h', `${h}px`);
    };
    setFooterHeight();
    window.addEventListener('resize', setFooterHeight);
    return () => window.removeEventListener('resize', setFooterHeight);
  }, []);

  return (
    <footer id="site-footer" className="footer">
      <div className="footer-content">
        <div className="footer-top">
          <p className="university-name">Universidad Técnica de Manabí</p>
          <p className="slogan">Formando profesionales con excelencia y compromiso</p>
        </div>
        <div className="footer-bottom">
          <p className="copyright">
            &copy; {new Date().getFullYear()} Todos los derechos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
