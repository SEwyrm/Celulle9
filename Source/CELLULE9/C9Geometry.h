#pragma once
#include "CoreMinimal.h"
#include "ProceduralMeshComponent.h"

// Geometry is batched per carriage. Vertex colours carry the art palette.
struct FC9Geometry
{
    TArray<FVector> Vertices, Normals;
    TArray<int32> Triangles;
    TArray<FVector2D> UV;
    TArray<FLinearColor> Colors;
    TArray<FProcMeshTangent> Tangents;

    void Box(FVector Center, FVector Size, FLinearColor Color, float Radius = 2.f);
    void Apply(UProceduralMeshComponent* Mesh, int32 Section) const;
};

namespace C9Art
{
    UMaterialInterface* Surface();
    UMaterialInterface* Glow();
    FLinearColor Ivory();
    FLinearColor Enamel();
    FLinearColor Metal();
    FLinearColor Rubber();
    FLinearColor Seat();
    FLinearColor Glass();
    FLinearColor Amber();
    FLinearColor Tube();
}
