"""
Definición de rutas RESTful de Boreal Libros bajo /api/v1/.
"""

from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    AutorViewSet,
    CurrentUserAPIView,
    CustomTokenObtainPairView,
    DashboardSummaryAPIView,
    GeneroViewSet,
    HealthCheckAPIView,
    LibroViewSet,
    PedidoViewSet,
)

router = DefaultRouter()
router.register(r'autores', AutorViewSet, basename='autor')
router.register(r'generos', GeneroViewSet, basename='genero')
router.register(r'libros', LibroViewSet, basename='libro')
router.register(r'pedidos', PedidoViewSet, basename='pedido')

urlpatterns = [
    path('health/', HealthCheckAPIView.as_view(), name='api-health'),
    path('dashboard/', DashboardSummaryAPIView.as_view(), name='api-dashboard'),
    path('auth/login/', CustomTokenObtainPairView.as_view(), name='token-obtain-pair'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('auth/me/', CurrentUserAPIView.as_view(), name='auth-me'),
    path('', include(router.urls)),
]
