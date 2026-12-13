"""
URL patterns for the routing app.
"""
from django.urls import path
from . import views

urlpatterns = [
    path('health/', views.health_check, name='health_check'),
    path('calculate/', views.calculate_routes, name='calculate_routes'),
    path('history/', views.get_route_history, name='route_history'),
    path('detail/<uuid:request_id>/', views.get_route_detail, name='route_detail'),
    path('heatmap/', views.get_weather_heatmap, name='weather_heatmap'),
    path('search/', views.search_locations, name='search_locations'),
]