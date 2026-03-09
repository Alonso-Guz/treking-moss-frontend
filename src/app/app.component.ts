import { Component, OnInit, OnDestroy } from '@angular/core';
import { RouterOutlet, Router } from '@angular/router';
import { AuthService } from './auth/services/auth.service';
import { CarritoService } from './cliente/carrito/services/carrito.service';
import { ToastrService } from 'ngx-toastr';
import Swal from 'sweetalert2';

declare global {
  interface Window {
    watsonAssistantInstance: any;
  }
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss'
})
export class AppComponent implements OnInit, OnDestroy {
  title = 'thekingmoss-frontend-angular';
  private watsonLoginListener?: (event: Event) => void;
  private watsonCarritoListener?: (event: Event) => void;

  constructor(
    private authService: AuthService,
    private router: Router,
    private carritoService: CarritoService,
    private toastr: ToastrService
  ) {}

  ngOnInit() {
    // Escuchar eventos del chatbot de Watson - Login
    this.watsonLoginListener = (event: Event) => {
      console.log('🎯 Evento watson-login recibido en Angular:', event);
      const customEvent = event as CustomEvent;
      console.log('🎯 Detalle del evento:', customEvent.detail);
      
      if (customEvent.detail && customEvent.detail.username && customEvent.detail.password) {
        console.log('✅ Credenciales válidas, llamando handleWatsonLogin...');
        this.handleWatsonLogin(customEvent.detail.username, customEvent.detail.password);
      } else {
        console.warn('⚠️ Evento watson-login recibido pero sin credenciales válidas:', customEvent.detail);
      }
    };
    
    window.addEventListener('watson-login', this.watsonLoginListener);
    console.log('✅ Listener de watson-login registrado en Angular');
    
    // --BY SHE: Escuchar eventos del chatbot de Watson - Agregar al carrito
    this.watsonCarritoListener = (event: Event) => {
      const customEvent = event as CustomEvent;
      if (customEvent.detail) {
        this.handleWatsonAddToCart(customEvent.detail);
      }
    };
    
    // --BY SHE: Registrar el listener para eventos de agregar al carrito
    window.addEventListener('watson-add-to-cart', this.watsonCarritoListener);
  }

  ngOnDestroy() {
    if (this.watsonLoginListener) {
      window.removeEventListener('watson-login', this.watsonLoginListener);
    }
    if (this.watsonCarritoListener) {
      window.removeEventListener('watson-add-to-cart', this.watsonCarritoListener);
    }
  }

  private handleWatsonLogin(username: string, password: string) {
    const credentials = {
      username: username,
      password: password
    };

    this.authService.login(credentials).subscribe({
      next: (response) => {
        console.log('Login exitoso desde Watson:', response);
        
        // Guardar datos en localStorage (AuthService ya lo hace, pero por si acaso)
        localStorage.setItem('token', response.token);
        localStorage.setItem('username', response.username);
        localStorage.setItem('roles', JSON.stringify(response.roles));
        localStorage.setItem('expirateAt', response.expirateAt.toString());
        localStorage.setItem('usuarioId', response.usuarioId.toString());

        // Notificar al carrito que hay un nuevo usuario
        this.carritoService.onLogin();

        // Redirección basada en roles
        const roles = response.roles;
        
        if (roles.includes('ROLE_ADMIN')) {
          this.toastr.success('Bienvenido Administrador', 'Éxito');
          this.router.navigate(['/admin/dashboard']);
        } else if (roles.includes('ROLE_USER')) {
          this.toastr.success('Bienvenido Usuario', 'Éxito');
          this.router.navigate(['/']);
        } else {
          this.toastr.warning('Ingresa correctamente tus credenciales', 'Rol no reconocido');
        }

        // Notificar al chatbot que el login fue exitoso
        if (window.watsonAssistantInstance) {
          window.watsonAssistantInstance.send({
            type: 'user_message',
            text: 'Login exitoso'
          });
        }
      },
      error: (error) => {
        console.error('Error al iniciar sesión desde Watson:', error);
        Swal.fire({
          title: "ERROR AL INICIAR SESIÓN",
          text: "CREDENCIALES INCORRECTAS",
          icon: "error",
          confirmButtonText: "Aceptar"
        });

        // Notificar al chatbot que hubo un error
        if (window.watsonAssistantInstance) {
          window.watsonAssistantInstance.send({
            type: 'user_message',
            text: 'Error en el login'
          });
        }
      }
    });
  }

  // --BY SHE: Método para manejar agregar producto al carrito desde Watson
  private handleWatsonAddToCart(data: any) {
    // --BY SHE: Verificar que el usuario esté autenticado
    if (!this.authService.isAutheticated()) {
      Swal.fire({
        title: 'Inicia sesión primero',
        text: 'Debes iniciar sesión para agregar productos al carrito.',
        icon: 'warning',
        confirmButtonText: 'Ir a login',
        showCancelButton: true,
        cancelButtonText: 'Cancelar'
      }).then((result) => {
        if (result.isConfirmed) {
          this.router.navigate(['/login']);
        }
      });
      return;
    }

    // --BY SHE: Extraer datos del producto desde el evento de Watson
    const productoId = Number(data.productoId || data.idProducto || data.id);
    let cantidad = data.cantidad;
    const nombreProducto = data.nombreProducto || data.nombre || 'Producto';

    // --BY SHE: Validar que el productoId sea válido
    if (!productoId || isNaN(productoId)) {
      Swal.fire({
        title: 'Error',
        text: 'ID de producto inválido.',
        icon: 'error',
        confirmButtonText: 'Aceptar'
      });
      return;
    }

    // --BY SHE: Convertir cantidad de texto a número (ej: "12" → 12, "5 unidades" → 5)
    if (typeof cantidad === 'string') {
      // Extraer números del texto (ej: "12" de "12 unidades")
      const cantidadMatch = cantidad.match(/\d+/);
      cantidad = cantidadMatch ? parseInt(cantidadMatch[0], 10) : 1;
    } else {
      cantidad = Number(cantidad) || 1;
    }

    // --BY SHE: Validar que la cantidad sea mayor a 0
    if (cantidad <= 0) {
      cantidad = 1;
    }

    console.log('Agregando al carrito desde Watson:', { productoId, cantidad });

    // --BY SHE: Llamar al servicio de carrito para agregar el producto
    this.carritoService.agregarProducto({
      productoId: productoId,
      cantidad: cantidad
    }).subscribe({
      next: (response) => {
        console.log('Producto agregado al carrito:', response);
        
        // --BY SHE: Mostrar confirmación con opciones para ver carrito o seguir comprando
        Swal.fire({
          title: '¡Producto agregado!',
          text: `${nombreProducto} (${cantidad} unidades) agregado al carrito.`,
          icon: 'success',
          confirmButtonText: 'Ver carrito',
          showCancelButton: true,
          cancelButtonText: 'Seguir comprando'
        }).then((result) => {
          if (result.isConfirmed) {
            this.router.navigate(['/carrito']);
          }
        });

        // --BY SHE: Notificar al chatbot que se agregó exitosamente
        if (window.watsonAssistantInstance) {
          window.watsonAssistantInstance.send({
            type: 'user_message',
            text: 'Producto agregado exitosamente'
          });
        }
      },
      error: (error) => {
        console.error('Error al agregar producto al carrito:', error);
        
        // --BY SHE: Manejar errores y mostrar mensaje al usuario
        let mensaje = 'No se pudo agregar el producto al carrito.';
        if (error.error?.message) {
          mensaje = error.error.message;
        } else if (error.message) {
          mensaje = error.message;
        }

        Swal.fire({
          title: 'Error',
          text: mensaje,
          icon: 'error',
          confirmButtonText: 'Aceptar'
        });

        // --BY SHE: Notificar al chatbot que hubo un error
        if (window.watsonAssistantInstance) {
          window.watsonAssistantInstance.send({
            type: 'user_message',
            text: 'Error al agregar producto'
          });
        }
      }
    });
  }
}
