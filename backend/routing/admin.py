"""
Admin configuration for the routing app.
"""
from django.contrib import admin
from .models import RouteRequest, RouteOption, WeatherCheckpoint


@admin.register(RouteRequest)
class RouteRequestAdmin(admin.ModelAdmin):
    list_display = ['id', 'origin', 'destination', 'departure_time', 'load_weight_lbs', 'created_at']
    list_filter = ['created_at', 'departure_time']
    search_fields = ['origin', 'destination']
    readonly_fields = ['id', 'created_at']
    ordering = ['-created_at']


@admin.register(RouteOption)
class RouteOptionAdmin(admin.ModelAdmin):
    list_display = ['id', 'request', 'name', 'distance_miles', 'duration_hours', 'avg_risk_score', 'is_recommended']
    list_filter = ['is_recommended', 'name']
    search_fields = ['request__origin', 'request__destination']
    readonly_fields = ['id', 'created_at']
    ordering = ['request', '-is_recommended']


@admin.register(WeatherCheckpoint)
class WeatherCheckpointAdmin(admin.ModelAdmin):
    list_display = ['id', 'route', 'sequence', 'latitude', 'longitude', 'load_adjusted_risk', 'eta']
    list_filter = ['load_adjusted_risk', 'wind_risk', 'rain_risk', 'snow_risk']
    search_fields = ['route__request__origin', 'route__request__destination']
    readonly_fields = ['id']
    ordering = ['route', 'sequence']