'use client';

import React from 'react';
import './Navbar.css';

const Navbar = () => {
  return (
    <div className="navbar-container">
      <div className="navbar-card">
        <h1>Velocity</h1>

        <div className="navbar-actions">
          {/* Selector de red — muestra las 7 redes configuradas */}
          <appkit-network-button />

          {/* Botón de conexión — soporta EVM, Solana y Tron */}
          <appkit-button
            balance="hide"
            size="md"
          />
        </div>
      </div>
    </div>
  );
};

export default Navbar;
