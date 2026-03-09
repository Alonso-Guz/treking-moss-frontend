import { Component, OnInit } from '@angular/core';
import { NavbarComponent } from "../layout/navbar/navbar.component";
import { FooterComponent } from "../layout/footer/footer.component";
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterModule, NavigationEnd } from '@angular/router';
import { ProductoCard, ProductoResponse } from '../../interface/entities/producto.interface';
import { ProductoImagenResponse } from '../../interface/entities/producto-imagen.interface';
import { ProductoService } from '../../admin/producto/services/producto.service';
import { ProductoImagenService } from '../../admin/producto/services/producto-imagen.service';
import { SolesPipe } from '../../soles.pipe';
import { CarritoService } from '../carrito/services/carrito.service';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-producto',
  standalone: true,
  imports: [CommonModule, NavbarComponent, FooterComponent, RouterModule, SolesPipe],
  templateUrl: './producto.component.html',
  styleUrl: './producto.component.scss'
})
export class ProductoComponent implements OnInit {

  productosDestacados: ProductoCard[] = [];
  imagenes: ProductoImagenResponse[] = [];
  categoriaActual: 'todos' | 'Musgo Vivo' | 'Musgo Deshidratado' = 'todos';
  // --BY SHE: Variables para búsqueda local sin dependencias
  allProductos: ProductoCard[] = [];
  searchTerm: string = '';
  // --she

  constructor(
    private productoService: ProductoService,
    private productoImagenService: ProductoImagenService,
    private carritoService: CarritoService,
    private route: ActivatedRoute,
    private router: Router
  ) {}

  ngOnInit(): void {
    // Resolver categoría desde la URL y cargar productos
    this.resolverCategoriaDesdeUrl();
    // --BY SHE: Leer query param 'q' para búsqueda desde el navbar
    this.route.queryParamMap.subscribe(params => {
      const q = params.get('q') || '';
      this.searchTerm = q;
      this.applyFilters();
    });
    // --she
    this.router.events.subscribe(event => {
      if (event instanceof NavigationEnd) {
        this.resolverCategoriaDesdeUrl();
      }
    });

    this.cargarImagenes();
  }

  private resolverCategoriaDesdeUrl() {
    const url = this.router.url;
    if (url.includes('/producto/musgo-vivo')) {
      this.categoriaActual = 'Musgo Vivo';
      this.cargarProductosPorCategoria('Musgo Vivo');
    } else if (url.includes('/producto/musgo-deshidratado')) {
      this.categoriaActual = 'Musgo Deshidratado';
      this.cargarProductosPorCategoria('Musgo Deshidratado');
    } else {
      this.categoriaActual = 'todos';
      this.cargarProductos();
    }
  }

  cargarProductos() {
    // --BY SHE: Código anterior comentado para incorporar búsqueda y filtrado
    // this.productoService.obtenerListaProductos().subscribe({
    //   next: (data: ProductoResponse[]) => {
    //     this.productosDestacados = data.map(p => ({
    //       ...p,
    //       imagenUrl: 'assets/images/default.jpg'
    //     }));
    //     if (this.imagenes.length > 0) {
    //       this.asignarImagenes()
    //     }
    //   },
    //   error: (err) => {
    //     console.error('Error al cargar productos:', err);
    //     this.productosDestacados = [
    //       {
    //         idProducto: 0,
    //         nombreProducto: 'Error al cargar',
    //         descripcion: 'Intenta más tarde',
    //         stock: 0,
    //         precioUnitario: 0,
    //         descuento: 0,
    //         categoriaId: 0,
    //         nombreCategoria: '',
    //         imagenUrl: 'assets/images/default.jpg'
    //       }
    //     ]
    //   }
    // });
    // --she

    // --BY SHE: Nueva implementación con almacenamiento en allProductos y aplicación de filtros
    this.productoService.obtenerListaProductos().subscribe({
      next: (data: ProductoResponse[]) => {
        this.allProductos = data.map(p => ({
          ...p,
          imagenUrl: 'assets/images/default.jpg'
        }));
        this.applyFilters();
      },
      error: (err) => {
        console.error('Error al cargar productos:', err);
        this.allProductos = [];
        this.productosDestacados = [];
      }
    });
    // --she
  }

  cargarProductosPorCategoria(nombreCategoria: 'Musgo Vivo' | 'Musgo Deshidratado') {
    // --BY SHE: Código anterior comentado para unificar flujo de filtrado
    // this.productoService.obtenerListarProductoPorNombreCategoria(nombreCategoria).subscribe({
    //   next: (data: ProductoResponse[]) => {
    //     this.productosDestacados = data.map(p => ({
    //       ...p,
    //       imagenUrl: 'assets/images/default.jpg'
    //     }));
    //     if (this.imagenes.length > 0) {
    //       this.asignarImagenes();
    //     }
    //   },
    //   error: (err) => {
    //     console.error('Error al cargar productos por categoría:', err);
    //     this.productosDestacados = [];
    //   }
    // });
    // --she

    // --BY SHE: Para mantener consistencia, traemos todo y filtramos localmente según categoría
    this.categoriaActual = nombreCategoria;
    if (this.allProductos.length === 0) {
      this.cargarProductos();
    } else {
      this.applyFilters();
    }
    // --she
  }

  // --BY SHE: Normalización de texto para búsquedas (sin acentos, minúsculas)
  private normalize(text: string): string {
    return (text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  // --BY SHE: Distancia Levenshtein simple para similitud básica
  private levenshtein(a: string, b: string): number {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }
    return dp[m][n];
  }

  // --BY SHE: Criterio de coincidencia flexible (substring, tokens y distancia)
  private matchesQuery(p: ProductoCard, query: string): boolean {
    if (!query) return true;
    const q = this.normalize(query);
    const hay = [p.nombreProducto, p.descripcion, p.nombreCategoria]
      .map(s => this.normalize(s || ''))
      .join(' ');

    if (hay.includes(q)) return true; // coincidencia directa

    const tokens = q.split(/\s+/).filter(Boolean);
    const hayTokens = hay.split(/\s+/).filter(Boolean);
    // algún token coincide parcialmente
    if (tokens.some(t => hayTokens.some(h => h.includes(t)))) return true;

    // distancia permitida pequeña
    const minDist = Math.min(...hayTokens.map(h => this.levenshtein(h, q)));
    return minDist <= 2; // umbral básico
  }

  // --BY SHE: Aplicar filtros de categoría y búsqueda
  private applyFilters() {
    const byCategory = this.categoriaActual === 'todos'
      ? this.allProductos
      : this.allProductos.filter(p => p.nombreCategoria === this.categoriaActual);

    const bySearch = byCategory.filter(p => this.matchesQuery(p, this.searchTerm));
    this.productosDestacados = bySearch.map(p => ({ ...p }));
    if (this.imagenes.length > 0) {
      this.asignarImagenes();
    }
  }

  // --BY SHE: Evento de entrada para la barra de búsqueda
  onSearchChange(term: string) {
    this.searchTerm = term || '';
    this.applyFilters();
  }
  // --she

  cargarImagenes() {
    this.productoImagenService.obtenerListaProductosImagen().subscribe({
      next: (data: ProductoImagenResponse[]) => {
        this.imagenes = data;
        console.log('Imágenes cargadas:', data)
        this.asignarImagenes();
      },
      error: (err) => {
        console.error('Error al cargar imagenes:', err)
      }
    })
  }

  asignarImagenes() {
    console.log('Productos destacados:', this.productosDestacados);
    console.log('Imágenes cargadas:', this.imagenes);

    this.productosDestacados = this.productosDestacados.map(producto => {
      const imagen = this.imagenes.find(img => img.productoId === producto.idProducto);

      console.log(`Buscando imagen para productoId ${producto.idProducto}:`, imagen); // 🔍 Depuración

      return {
        ...producto,
        imagenUrl: imagen
          ? `http://localhost:8080/imagesProducts/${imagen.imagenUrl.replace(/\\/g, '/')}`
          : 'assets/images/default.jpg'
      };
    });
  }

  handleImageError(event: any) {
    event.target.src = 'assets/images/default.jpg';
  }

  addToCart(producto: ProductoResponse) {
    const productoCard: ProductoCard = {
      ...producto,
      imagenUrl: this.obtenerImagenUrl(producto.idProducto)
    };

    this.carritoService.agregarProducto({
      productoId: producto.idProducto,
      cantidad: 1
    }).subscribe({
      next: () => {
        Swal.fire({
          title: 'Añadido al carrito',
          text: `1x ${producto.nombreProducto} agregado.`,
          icon: 'success',
          confirmButtonText: 'Aceptar'
        });
      }
    })

  }

  // Método para obtener la URL de la imagen
  obtenerImagenUrl(productoId: number): string {
    const imagen = this.imagenes.find(img => img.productoId === productoId);
    return imagen
      ? `http://localhost:8080/imagesProducts/${imagen.imagenUrl.replace(/\\/g, '/')}`
      : 'assets/images/default.jpg';
  }

}
